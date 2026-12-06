// SPDX-License-Identifier: MIT
pragma solidity 0.8.35;

/// @notice Used ONLY as eth_call state-override code; never deployed or granted a role.
/// It simulates the atomic calls originating from the selected broadcaster address.
contract AtomicExecutionSimulator {
    struct Call { address target; uint256 value; bytes callData; }
    function execute(bytes32, bytes calldata encodedCalls) external payable {
        Call[] memory calls = abi.decode(encodedCalls, (Call[]));
        for (uint256 i; i < calls.length; ++i) {
            (bool ok, bytes memory result) = calls[i].target.call{value:calls[i].value}(calls[i].callData);
            if (!ok) { assembly ("memory-safe") { revert(add(result, 32), mload(result)) } }
        }
    }
}
