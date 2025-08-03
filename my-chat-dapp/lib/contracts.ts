// /lib/contracts.ts
import Web3 from 'web3';
import { AbiItem } from 'web3-utils';
import { CHAT_REGISTRY_ADDRESS, CHAT_REGISTRY_ABI, USER_CHAT_MANAGER_ABI } from './constants';

// --- Helper Functions ---
const getRegistryContract = (web3: Web3) => new web3.eth.Contract(CHAT_REGISTRY_ABI as AbiItem[], CHAT_REGISTRY_ADDRESS);
const getManagerContract = (web3: Web3, address: string) => new web3.eth.Contract(USER_CHAT_MANAGER_ABI as AbiItem[], address);

async function sendTransaction(web3: Web3, tx: any, fromAddress: string) {
    try {
        const gas = await tx.estimateGas({ from: fromAddress });
        const gasPrice = await web3.eth.getGasPrice();
        
        console.log(`Sending transaction from ${fromAddress} with gas: ${gas}`);
        
        return await tx.send({
            from: fromAddress,
            gas: gas,
            gasPrice: gasPrice
        });
    } catch (error) {
        console.error("Transaction failed:", error);
        const err = error as any;
        if (err.message && err.message.includes("reverted")) {
            const reasonMatch = err.message.match(/reason: '([^']+)'/);
            if (reasonMatch && reasonMatch[1]) {
                throw new Error(`Transaction reverted: ${reasonMatch[1]}`);
            }
        }
        throw err;
    }
}

// --- READ-ONLY FUNCTIONS ---

/**
 * @notice SỬA LẠI: Gọi đúng hàm `getUserContract`
 */
export const checkUserContract = async (web3: Web3, userAddress: string): Promise<string | null> => {
    const registry = getRegistryContract(web3);
    const contractAddress: string = await registry.methods.getUserContract(userAddress).call();
    return contractAddress !== '0x0000000000000000000000000000000000000000' ? contractAddress : null;
};

export const getAllConversationIds = async (web3: Web3, managerAddress: string): Promise<string[]> => {
    const manager = getManagerContract(web3, managerAddress);
    const idsBytes32: string[] = await manager.methods.getAllConversationIds().call();
    return idsBytes32.map(id => web3.utils.hexToUtf8(id).replace(/\0/g, ''));
};

export const fetchHistory = async (web3: Web3, managerAddress: string, conversationId: string, page: number, pageSize: number) => {
    const manager = getManagerContract(web3, managerAddress);
    const conversationIdBytes32 = web3.utils.padRight(web3.utils.utf8ToHex(conversationId), 64);
    return await manager.methods.getHistory(conversationIdBytes32, page, pageSize).call();
};

// --- WRITE FUNCTIONS ---

export const createUserContract = async (web3: Web3, fromAddress: string) => {
    const registry = getRegistryContract(web3);
    const tx = registry.methods.createUserContract();
    return sendTransaction(web3, tx, fromAddress);
};

export const startNewConversation = async (web3: Web3, fromAddress: string, managerAddress: string, newConversationId: string) => {
    const manager = getManagerContract(web3, managerAddress);
    const newConvIdBytes = web3.utils.padRight(web3.utils.utf8ToHex(newConversationId), 64);
    const tx = manager.methods.startNewConversation(newConvIdBytes);
    return sendTransaction(web3, tx, fromAddress);
};

/**
 * @notice SỬA LẠI: Loại bỏ hoàn toàn tham số phí
 */
export const sendMessage = async (
    web3: Web3, 
    fromAddress: string, 
    managerAddress: string, 
    conversationId: string, 
    encryptedContent: string, 
    imageUrls: string[]
) => {
    const manager = getManagerContract(web3, managerAddress);
    const conversationIdBytes32 = web3.utils.padRight(web3.utils.utf8ToHex(conversationId), 64);
    const tx = manager.methods.sendMessage(conversationIdBytes32, encryptedContent, imageUrls || []);
    // Không còn `value` (phí) nữa
    return sendTransaction(web3, tx, fromAddress);
};

export const deleteConversation = async (web3: Web3, fromAddress: string, managerAddress: string, conversationIdToDelete: string) => {
    const manager = getManagerContract(web3, managerAddress);
    const delConvIdBytes = web3.utils.padRight(web3.utils.utf8ToHex(conversationIdToDelete), 64);
    const tx = manager.methods.deleteConversation(delConvIdBytes);
    return sendTransaction(web3, tx, fromAddress);
};