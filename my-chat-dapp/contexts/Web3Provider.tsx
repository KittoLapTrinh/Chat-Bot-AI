'use client';

import { createContext, useState, useEffect, ReactNode, useCallback } from 'react';
import Web3 from 'web3';
import { getPublicKeyFromPrivate } from '../lib/encryption';

const ENCRYPTION_KEY_MESSAGE = "Generate my unique encryption key for On-Chain AI Chat. This is safe and does not cost gas.";

interface UserKeys {
    publicKey: string;
    privateKey: string;
}

interface Web3ContextType {
    account: string | null;
    userKeys: UserKeys | null;
    isLoggedIn: boolean;
    isLoading: boolean;
    login: (pk: string) => Promise<void>;
    logout: () => void;
    userChatManagerAddress: string | null;
    setUserChatManagerAddress: (address: string | null) => void;
    getReadOnlyWeb3: () => Web3;
    getWeb3WithSigner: () => Web3 | null;
}

export const Web3Context = createContext<Web3ContextType | null>(null);

const getReadOnlyWeb3 = () => {
    const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL;
    if (!rpcUrl) throw new Error("NEXT_PUBLIC_RPC_URL is not configured in .env.local");
    return new Web3(rpcUrl);
};

export const Web3Provider = ({ children }: { children: ReactNode }) => {
    const [account, setAccount] = useState<string | null>(null);
    const [privateKey, setPrivateKey] = useState<string | null>(null);
    const [userKeys, setUserKeys] = useState<UserKeys | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [userChatManagerAddress, setUserChatManagerAddress] = useState<string | null>(null);

    const logout = useCallback(() => {
        sessionStorage.removeItem('userPrivateKey');
        setAccount(null);
        setPrivateKey(null);
        setUserKeys(null);
        setUserChatManagerAddress(null);
    }, []);

    // *** HÀM `generateUserKeys` ĐƯỢC VIẾT LẠI HOÀN TOÀN ***
    // Hàm này giờ thực hiện ký offline, không cần RPC call.
    const generateUserKeys = (userPrivateKey: string) => {
        try {
            const web3 = new Web3(); // Chỉ dùng cho các hàm tiện ích, không cần provider

            // 1. Hash tin nhắn
            const messageHash = web3.utils.sha3(ENCRYPTION_KEY_MESSAGE);
            if (!messageHash) throw new Error("Could not hash the encryption key message.");
            
            // 2. Ký vào hash bằng private key (offline)
            const signatureObject = web3.eth.accounts.sign(messageHash, userPrivateKey);

            // 3. Lấy chuỗi hex của chữ ký từ đối tượng
            const signature = signatureObject.signature;

            // 4. Băm chữ ký để tạo ra private key cho việc mã hóa
            const encryptionPrivateKey = web3.utils.sha3(signature);
            if (!encryptionPrivateKey) {
                throw new Error("Could not create encryption private key from signature hash.");
            }

            const encryptionPublicKey = getPublicKeyFromPrivate(encryptionPrivateKey);
            setUserKeys({ privateKey: encryptionPrivateKey, publicKey: encryptionPublicKey });
            
            return true;
        } catch (error) {
            console.error("Could not generate encryption keys:", error);
            alert("Failed to generate encryption keys. See console for details.");
            logout();
            return false;
        }
    };

    // Hàm login bằng private key (đã được đơn giản hóa)
    const login = async (pk: string) => {
        setIsLoading(true);
        try {
            const web3 = new Web3(); 
            const pkWithPrefix = pk.startsWith('0x') ? pk : '0x' + pk;

            // Lấy thông tin account từ private key
            const userAccount = web3.eth.accounts.privateKeyToAccount(pkWithPrefix);

            // Tạo các key mã hóa
            const keysGenerated = generateUserKeys(pkWithPrefix);

            if (keysGenerated) {
                setPrivateKey(pkWithPrefix);
                setAccount(userAccount.address);
                sessionStorage.setItem('userPrivateKey', pkWithPrefix);
            }
        } catch (error) {
            console.error("Login failed:", error);
            alert("Invalid private key or an error occurred during login.");
            logout();
        } finally {
            setIsLoading(false);
        }
    };

    // Hàm helper để cung cấp một instance web3 có thể ký giao dịch
    const getWeb3WithSigner = useCallback((): Web3 | null => {
        if (!privateKey) {
            console.error("User not logged in. Cannot sign transaction.");
            return null;
        }
        const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL;
        if (!rpcUrl) throw new Error("NEXT_PUBLIC_RPC_URL is not configured.");
        
        const web3 = new Web3(rpcUrl);
        const signer = web3.eth.accounts.privateKeyToAccount(privateKey);
        web3.eth.accounts.wallet.add(signer);
        web3.eth.defaultAccount = signer.address;
        return web3;
    }, [privateKey]);
    
    useEffect(() => {
        const autoLogin = async () => {
            const storedPk = sessionStorage.getItem('userPrivateKey');
            if (storedPk) {
                await login(storedPk);
            }
            setIsLoading(false);
        };
        autoLogin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <Web3Context.Provider value={{
            account,
            userKeys,
            isLoggedIn: !!account,
            isLoading,
            login,
            logout,
            userChatManagerAddress,
            setUserChatManagerAddress,
            getReadOnlyWeb3,
            getWeb3WithSigner
        }}>
            {children}
        </Web3Context.Provider>
    );
};