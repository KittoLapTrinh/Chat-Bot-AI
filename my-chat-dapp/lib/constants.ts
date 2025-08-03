// /lib/constants.ts
import ChatRegistryAbi from '../abis/ChatRegistry.json';
import UserChatManagerAbi from '../abis/UserChatManager.json';

// Thay thế bằng địa chỉ contract của bạn sau khi deploy
export const CHAT_REGISTRY_ADDRESS = "0x9d9D1078105c834A951929de032aED6673a3E251"; 

export const CHAT_REGISTRY_ABI = ChatRegistryAbi as any;
export const USER_CHAT_MANAGER_ABI = UserChatManagerAbi as any;

// Public key của AI (bạn sẽ tạo một cặp khóa cho AI và lưu public key ở đây)
export const AI_PUBLIC_KEY = "0x587d234803ba9BFd7870A5Eb6572f0Aa1B3C481A"; 