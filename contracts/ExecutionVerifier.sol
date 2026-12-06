// SPDX-License-Identifier: MIT
pragma solidity 0.8.35;

import {EngineBlox} from "@bloxchain/contracts/core/lib/EngineBlox.sol";

interface IExecutionRecords {
    function getTransaction(uint256 txId) external view returns (EngineBlox.TxRecord memory);
}

/// @notice A read-only postcondition for an atomic wallet batch. No spending methods.
/// @dev The governed account grants this contract a role with no execution permissions.
contract ExecutionVerifier {
    address public immutable governedAccount;
    error ExecutionNotCompleted(uint256 txId);
    error ExecutionDoesNotMatch(uint256 txId);

    constructor(address account) { require(account.code.length > 0); governedAccount = account; }

    function assertCompleted(uint256 txId, bytes32 paramsHash) external view {
        EngineBlox.TxRecord memory record = IExecutionRecords(governedAccount).getTransaction(txId);
        if (record.status != EngineBlox.TxStatus.COMPLETED) revert ExecutionNotCompleted(txId);
        if (keccak256(abi.encode(record.params)) != paramsHash) revert ExecutionDoesNotMatch(txId);
    }
}
