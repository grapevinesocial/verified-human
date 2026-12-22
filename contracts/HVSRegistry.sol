// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * What a successor reads from the contract it replaces. See the constructor.
 */
interface IHVSRegistryPredecessor {
    function retired() external view returns (bool);

    function lastGoodDay() external view returns (uint32);

    function stateAfter(uint32 day)
        external
        view
        returns (bytes32 contentHash, bytes32 revocationHash, bytes32 badgeStateHash);
}

/**
 * @title HVSRegistry
 * @notice GrapeVine Social's daily record. One record per UTC day, written once.
 *
 * WHAT THIS CONTRACT DOES
 *   - One fixed publisher, set when the contract is deployed, writes one record per UTC calendar
 *     day, in order, with no day skipped. A day with nothing to record still gets a record.
 *   - A day can be recorded only after it has ended (by the chain's clock).
 *   - Each record is linked to the one before it, so the records form one chain.
 *   - Anyone can check that an entry is part of a day's record: verifyCredential and verifyLink.
 *
 * WHAT IT HAS NO FUNCTION FOR
 *   - changing or removing a record; adding or replacing the publisher; pausing; upgrading;
 *     raising a badge type's cap or changing a badge type; receiving or sending money.
 *   There is no owner and no administrator. The address that deployed it has no rights.
 *
 * RETIRING
 *   A second, separate address (the retire key) can do exactly one thing, once: retire the
 *   contract, naming the last day whose record is good. After that every write is refused. The
 *   retire key cannot write a record and the publisher cannot retire. A replacement contract names
 *   this one in its own constructor and continues from the day after the last good day; nothing
 *   here points forward to it.
 *
 * THE NUMBERS AND HASHES (every hash is SHA-256)
 *   day            Unix time / 86400, the UTC calendar day.
 *   leaf           SHA-256(0x00 || entry)
 *   node           SHA-256(0x01 || smaller || larger), the two children ordered as numbers
 *   odd node       goes up to the next level unchanged
 *   no entries     root = SHA-256(0x02), count = 0
 *   revocations    hash(day) = SHA-256(hash(day - 1) || that day's new entries, ascending)
 *   badge hash     SHA-256(abi.encode(newBadgeTypes, badgeRanges)) of that day's record
 *   badge state    SHA-256 over every badge type in the order added:
 *                  nameHash || cap || artHash || nextSerial, each as 32 bytes
 *   content hash   SHA-256 over these 13 values, each as 32 bytes, in this order:
 *                  previous content hash, day, credentialRoot, credentialCount, linkRoot,
 *                  linkCount, batchFileHash, policySetHash, signingKeyFingerprint,
 *                  revocationHash, badgeHash, correctsDay, correctionNoteHash
 *   The block's time and number are in no hash, so the same records give the same content hashes
 *   on every chain. The first record of a contract with no predecessor links to 32 zero bytes.
 */
contract HVSRegistry {
    // ───────────────────────────── inputs ─────────────────────────────

    /// A badge type is declared once, inside a record, and never changes.
    struct NewBadgeType {
        bytes32 nameHash;
        uint64 cap;
        bytes32 artHash;
    }

    /// Serials firstSerial .. firstSerial + count - 1 of one badge type, added by one record.
    struct BadgeRange {
        bytes32 nameHash;
        uint64 firstSerial;
        uint64 count;
    }

    /// A badge type handed over from a retired predecessor.
    struct InheritedBadgeType {
        bytes32 nameHash;
        uint64 cap;
        bytes32 artHash;
        uint64 nextSerial;
    }

    /// One day's record, as the publisher submits it.
    struct DayRecord {
        uint32 day;
        bytes32 credentialRoot;
        uint32 credentialCount;
        bytes32 linkRoot;
        uint32 linkCount;
        bytes32 batchFileHash;
        bytes32 policySetHash;
        bytes32 signingKeyFingerprint;
        bytes32[] newRevocations;
        NewBadgeType[] newBadgeTypes;
        BadgeRange[] badgeRanges;
        uint32 correctsDay;
        bytes32 correctionNoteHash;
    }

    // ───────────────────────────── storage ─────────────────────────────

    /// One day's record, as stored. recordedAt is the block time; it is in no hash.
    struct Record {
        bytes32 credentialRoot;
        bytes32 linkRoot;
        bytes32 batchFileHash;
        bytes32 policySetHash;
        bytes32 signingKeyFingerprint;
        bytes32 revocationHash;
        bytes32 badgeHash;
        bytes32 badgeStateHash;
        bytes32 correctionNoteHash;
        bytes32 contentHash;
        uint32 credentialCount;
        uint32 linkCount;
        uint32 correctsDay;
        uint64 recordedAt;
    }

    struct BadgeType {
        bytes32 artHash;
        uint64 cap;
        uint64 nextSerial;
    }

    uint256 private constant SECONDS_PER_DAY = 86400;

    /// How far back retire() may reach when newer records exist.
    uint32 public constant RETIRE_WINDOW_DAYS = 7;

    /// The root of a tree with no entries: SHA-256 of the single byte 0x02.
    bytes32 public constant EMPTY_ROOT = 0xdbc1b4c900ffe48d575b5da5c638040125f65db0fe3e24494b76ea986457d986;

    address public immutable publisher;
    address public immutable retireKey;
    address public immutable predecessor;
    uint32 public immutable firstDay;

    bytes32 private immutable _initialContentHash;
    bytes32 private immutable _initialRevocationHash;
    bytes32 private immutable _initialBadgeStateHash;

    /// The last recorded day. firstDay - 1 until the first record is written.
    uint32 public lastDay;

    /// Set by retire(). Meaningful only when retired is true.
    uint32 public lastGoodDay;

    bool public retired;

    mapping(uint32 => Record) private _records;
    mapping(bytes32 => BadgeType) private _badgeTypes;
    bytes32[] private _badgeTypeNames;

    // ───────────────────────────── events and errors ─────────────────────────────

    event DayRecorded(
        uint32 indexed day,
        bytes32 contentHash,
        bytes32 credentialRoot,
        uint32 credentialCount,
        bytes32 linkRoot,
        uint32 linkCount,
        bytes32 revocationHash,
        uint32 newRevocationCount,
        bytes32 badgeHash
    );
    event BadgeTypeAdded(uint32 indexed day, bytes32 indexed nameHash, uint64 cap, bytes32 artHash);
    event BadgeSerialsAdded(uint32 indexed day, bytes32 indexed nameHash, uint64 firstSerial, uint64 count);
    event Retired(uint32 lastGoodDay);

    error BadKeys();
    error BadFirstDay();
    error BadInheritance();
    error PredecessorNotRetired();
    error NotPublisher();
    error NotRetireKey();
    error IsRetired();
    error WrongDay(uint32 expected, uint32 got);
    error DayNotEnded(uint32 day, uint256 endsAt);
    error EmptyRootMismatch();
    error RevocationsNotAscending();
    error BadBadgeType(bytes32 nameHash);
    error BadgeTypeExists(bytes32 nameHash);
    error BadgeTypeUnknown(bytes32 nameHash);
    error BadgeRangesNotAscending();
    error BadgeRangeEmpty(bytes32 nameHash);
    error BadgeRangeNotNext(bytes32 nameHash, uint64 expected, uint64 got);
    error BadgeCapExceeded(bytes32 nameHash, uint64 cap, uint64 lastSerial);
    error BadCorrection();
    error BadLastGoodDay();
    error NoRecord(uint32 day);

    // ───────────────────────────── deployment ─────────────────────────────

    /**
     * @param publisher_   the one address that may write records, for the life of the contract
     * @param retireKey_   the one address that may retire it; never the publisher
     * @param firstDay_    the first day this contract records
     * @param predecessor_ the retired contract this one continues, or the zero address
     * @param inherited    the predecessor's badge types as they stood after its last good day,
     *                     in the order it added them; empty when there is no predecessor
     *
     * With no predecessor the first day cannot be earlier than the day of deployment, so nothing
     * from before the contract existed can be recorded. With a predecessor, the predecessor must
     * be retired, the first day must be the day after its last good day, and this contract takes
     * over its content hash, its revocation hash and its badge types (checked against the
     * predecessor's own badge state hash), so a cap cannot be reset by replacing the contract.
     */
    constructor(
        address publisher_,
        address retireKey_,
        uint32 firstDay_,
        address predecessor_,
        InheritedBadgeType[] memory inherited
    ) {
        if (publisher_ == address(0) || retireKey_ == address(0) || publisher_ == retireKey_) revert BadKeys();

        bytes32 content;
        bytes32 revocation;
        bytes32 badgeState;

        if (predecessor_ == address(0)) {
            if (firstDay_ < _today()) revert BadFirstDay();
            if (inherited.length != 0) revert BadInheritance();
            badgeState = _badgeStateHash();
        } else {
            IHVSRegistryPredecessor p = IHVSRegistryPredecessor(predecessor_);
            if (!p.retired()) revert PredecessorNotRetired();
            uint32 good = p.lastGoodDay();
            if (firstDay_ != good + 1) revert BadFirstDay();
            (content, revocation, badgeState) = p.stateAfter(good);
            for (uint256 i = 0; i < inherited.length; ++i) {
                InheritedBadgeType memory t = inherited[i];
                if (t.nameHash == bytes32(0) || t.cap == 0 || t.nextSerial == 0 || t.nextSerial > t.cap + 1) {
                    revert BadInheritance();
                }
                if (_badgeTypes[t.nameHash].cap != 0) revert BadInheritance();
                _badgeTypes[t.nameHash] = BadgeType({artHash: t.artHash, cap: t.cap, nextSerial: t.nextSerial});
                _badgeTypeNames.push(t.nameHash);
            }
            if (_badgeStateHash() != badgeState) revert BadInheritance();
        }

        publisher = publisher_;
        retireKey = retireKey_;
        predecessor = predecessor_;
        firstDay = firstDay_;
        _initialContentHash = content;
        _initialRevocationHash = revocation;
        _initialBadgeStateHash = badgeState;
        lastDay = firstDay_ - 1;
    }

    // ───────────────────────────── writing ─────────────────────────────

    /**
     * @notice Write the record for the next day. Publisher only.
     * @dev The day must be exactly the day after the last recorded one and must have ended.
     *      A record may say it corrects an earlier day: that is a note attached to THIS record.
     *      The earlier day's record stays exactly as it was written.
     */
    function record(DayRecord calldata r) external {
        if (msg.sender != publisher) revert NotPublisher();
        if (retired) revert IsRetired();

        uint32 expected = lastDay + 1;
        if (r.day != expected) revert WrongDay(expected, r.day);
        uint256 endsAt = (uint256(r.day) + 1) * SECONDS_PER_DAY;
        if (block.timestamp < endsAt) revert DayNotEnded(r.day, endsAt);

        if ((r.credentialCount == 0) != (r.credentialRoot == EMPTY_ROOT)) revert EmptyRootMismatch();
        if ((r.linkCount == 0) != (r.linkRoot == EMPTY_ROOT)) revert EmptyRootMismatch();

        if (r.correctsDay == 0) {
            if (r.correctionNoteHash != bytes32(0)) revert BadCorrection();
        } else if (r.correctsDay < firstDay || r.correctsDay >= r.day || r.correctionNoteHash == bytes32(0)) {
            revert BadCorrection();
        }

        (bytes32 prevContent, bytes32 prevRevocation, bytes32 prevBadgeState) = stateAfter(lastDay);

        Record storage s = _records[r.day];
        s.revocationHash = _chainRevocations(prevRevocation, r.newRevocations);
        (s.badgeHash, s.badgeStateHash) = _applyBadges(r, prevBadgeState);
        s.credentialRoot = r.credentialRoot;
        s.linkRoot = r.linkRoot;
        s.batchFileHash = r.batchFileHash;
        s.policySetHash = r.policySetHash;
        s.signingKeyFingerprint = r.signingKeyFingerprint;
        s.correctionNoteHash = r.correctionNoteHash;
        s.credentialCount = r.credentialCount;
        s.linkCount = r.linkCount;
        s.correctsDay = r.correctsDay;
        s.recordedAt = uint64(block.timestamp);
        s.contentHash = _contentHash(prevContent, r.day, s);

        lastDay = r.day;

        emit DayRecorded(
            r.day,
            s.contentHash,
            r.credentialRoot,
            r.credentialCount,
            r.linkRoot,
            r.linkCount,
            s.revocationHash,
            uint32(r.newRevocations.length),
            s.badgeHash
        );
    }

    /**
     * @notice Retire the contract. Retire key only, once.
     * @param lastGoodDay_ the last day whose record is good. It cannot be later than the last
     *        recorded day. It cannot reach back further than RETIRE_WINDOW_DAYS before today,
     *        except that naming the last recorded day itself is always allowed (it sets nothing
     *        aside). firstDay - 1 means no record of this contract is good.
     */
    function retire(uint32 lastGoodDay_) external {
        if (msg.sender != retireKey) revert NotRetireKey();
        if (retired) revert IsRetired();
        if (lastGoodDay_ > lastDay || lastGoodDay_ + 1 < firstDay) revert BadLastGoodDay();
        if (lastGoodDay_ != lastDay && uint256(lastGoodDay_) + RETIRE_WINDOW_DAYS < _today()) revert BadLastGoodDay();

        retired = true;
        lastGoodDay = lastGoodDay_;
        emit Retired(lastGoodDay_);
    }

    // ───────────────────────────── reading ─────────────────────────────

    /// The record of a day, exactly as it was written. Reverts if that day has no record.
    function getRecord(uint32 day) external view returns (Record memory) {
        if (!hasRecord(day)) revert NoRecord(day);
        return _records[day];
    }

    function hasRecord(uint32 day) public view returns (bool) {
        return day >= firstDay && day <= lastDay;
    }

    /// False for a day with no record, and for a day after the last good day of a retired contract.
    function isGoodDay(uint32 day) public view returns (bool) {
        return hasRecord(day) && !(retired && day > lastGoodDay);
    }

    /**
     * @notice The three running values as they stood after a day. For firstDay - 1 these are the
     *         values the contract started from.
     */
    function stateAfter(uint32 day)
        public
        view
        returns (bytes32 contentHash, bytes32 revocationHash, bytes32 badgeStateHash)
    {
        if (day + 1 == firstDay) {
            return (_initialContentHash, _initialRevocationHash, _initialBadgeStateHash);
        }
        if (!hasRecord(day)) revert NoRecord(day);
        Record storage s = _records[day];
        return (s.contentHash, s.revocationHash, s.badgeStateHash);
    }

    /**
     * @notice Is this credential entry part of that day's record?
     * @dev The leaf is built here from the entry, so a root or an inner value of the tree,
     *      offered as an entry, never passes.
     */
    function verifyCredential(uint32 day, bytes32 entry, bytes32[] calldata proof) external view returns (bool) {
        if (!isGoodDay(day)) return false;
        Record storage s = _records[day];
        return _inTree(s.credentialRoot, s.credentialCount, entry, proof);
    }

    /// The same check against that day's link entries.
    function verifyLink(uint32 day, bytes32 entry, bytes32[] calldata proof) external view returns (bool) {
        if (!isGoodDay(day)) return false;
        Record storage s = _records[day];
        return _inTree(s.linkRoot, s.linkCount, entry, proof);
    }

    /// A badge type's cap, art hash and next unused serial. exists is false for an unknown name.
    function badgeType(bytes32 nameHash)
        external
        view
        returns (bool exists, uint64 cap, bytes32 artHash, uint64 nextSerial)
    {
        BadgeType storage t = _badgeTypes[nameHash];
        return (t.cap != 0, t.cap, t.artHash, t.nextSerial);
    }

    function badgeTypeCount() external view returns (uint256) {
        return _badgeTypeNames.length;
    }

    /// Badge types in the order they were added.
    function badgeTypeNameAt(uint256 index) external view returns (bytes32) {
        return _badgeTypeNames[index];
    }

    // ───────────────────────────── internals ─────────────────────────────

    function _today() private view returns (uint32) {
        return uint32(block.timestamp / SECONDS_PER_DAY);
    }

    function _chainRevocations(bytes32 previous, bytes32[] calldata entries) private pure returns (bytes32) {
        for (uint256 i = 1; i < entries.length; ++i) {
            if (entries[i] <= entries[i - 1]) revert RevocationsNotAscending();
        }
        return sha256(abi.encodePacked(previous, entries));
    }

    function _applyBadges(DayRecord calldata r, bytes32 previousState)
        private
        returns (bytes32 badgeHash, bytes32 badgeStateHash)
    {
        for (uint256 i = 0; i < r.newBadgeTypes.length; ++i) {
            NewBadgeType calldata t = r.newBadgeTypes[i];
            if (t.nameHash == bytes32(0) || t.cap == 0) revert BadBadgeType(t.nameHash);
            if (_badgeTypes[t.nameHash].cap != 0) revert BadgeTypeExists(t.nameHash);
            _badgeTypes[t.nameHash] = BadgeType({artHash: t.artHash, cap: t.cap, nextSerial: 1});
            _badgeTypeNames.push(t.nameHash);
            emit BadgeTypeAdded(r.day, t.nameHash, t.cap, t.artHash);
        }

        bytes32 previousName;
        for (uint256 i = 0; i < r.badgeRanges.length; ++i) {
            BadgeRange calldata g = r.badgeRanges[i];
            if (i != 0 && g.nameHash <= previousName) revert BadgeRangesNotAscending();
            previousName = g.nameHash;

            BadgeType storage t = _badgeTypes[g.nameHash];
            if (t.cap == 0) revert BadgeTypeUnknown(g.nameHash);
            if (g.count == 0) revert BadgeRangeEmpty(g.nameHash);
            if (g.firstSerial != t.nextSerial) revert BadgeRangeNotNext(g.nameHash, t.nextSerial, g.firstSerial);
            uint64 lastSerial = g.firstSerial + g.count - 1;
            if (lastSerial > t.cap) revert BadgeCapExceeded(g.nameHash, t.cap, lastSerial);
            t.nextSerial = lastSerial + 1;
            emit BadgeSerialsAdded(r.day, g.nameHash, g.firstSerial, g.count);
        }

        badgeHash = sha256(abi.encode(r.newBadgeTypes, r.badgeRanges));
        badgeStateHash = (r.newBadgeTypes.length == 0 && r.badgeRanges.length == 0)
            ? previousState
            : _badgeStateHash();
    }

    function _badgeStateHash() private view returns (bytes32) {
        uint256 n = _badgeTypeNames.length;
        bytes32[] memory words = new bytes32[](n * 4);
        for (uint256 i = 0; i < n; ++i) {
            bytes32 name = _badgeTypeNames[i];
            BadgeType storage t = _badgeTypes[name];
            words[i * 4] = name;
            words[i * 4 + 1] = bytes32(uint256(t.cap));
            words[i * 4 + 2] = t.artHash;
            words[i * 4 + 3] = bytes32(uint256(t.nextSerial));
        }
        return sha256(abi.encodePacked(words));
    }

    function _contentHash(bytes32 previous, uint32 day, Record storage s) private view returns (bytes32) {
        bytes32[] memory words = new bytes32[](13);
        words[0] = previous;
        words[1] = bytes32(uint256(day));
        words[2] = s.credentialRoot;
        words[3] = bytes32(uint256(s.credentialCount));
        words[4] = s.linkRoot;
        words[5] = bytes32(uint256(s.linkCount));
        words[6] = s.batchFileHash;
        words[7] = s.policySetHash;
        words[8] = s.signingKeyFingerprint;
        words[9] = s.revocationHash;
        words[10] = s.badgeHash;
        words[11] = bytes32(uint256(s.correctsDay));
        words[12] = s.correctionNoteHash;
        return sha256(abi.encodePacked(words));
    }

    function _inTree(bytes32 root, uint32 count, bytes32 entry, bytes32[] calldata proof) private pure returns (bool) {
        if (count == 0) return false;
        bytes32 h = sha256(abi.encodePacked(bytes1(0x00), entry));
        for (uint256 i = 0; i < proof.length; ++i) {
            bytes32 p = proof[i];
            h = h < p ? sha256(abi.encodePacked(bytes1(0x01), h, p)) : sha256(abi.encodePacked(bytes1(0x01), p, h));
        }
        return h == root;
    }
}
