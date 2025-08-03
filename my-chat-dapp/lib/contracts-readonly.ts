// /lib/contracts-readonly.ts (TOÀN BỘ CODE MỚI)
import Web3 from 'web3';
import { Abi } from 'web3-types';
import { CHAT_REGISTRY_ADDRESS, CHAT_REGISTRY_ABI, USER_CHAT_MANAGER_ABI } from './constants';

const getRegistryContract = (web3: Web3) => new web3.eth.Contract(CHAT_REGISTRY_ABI as Abi, CHAT_REGISTRY_ADDRESS);
const getManagerContract = (web3: Web3, address: string) => new web3.eth.Contract(USER_CHAT_MANAGER_ABI as Abi, address);

export const checkUserContract = async (web3: Web3, userAddress: string): Promise<string | null> => {
    const registry = getRegistryContract(web3);
    const contractAddress: string = await registry.methods.userContracts(userAddress).call();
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