// /lib/encryption.ts
import * as ethCrypto from 'eth-crypto';

// Hàm này không cần nữa, nhưng giữ lại nếu bạn muốn dùng ở đâu đó
export const createIdentity = () => {
    return ethCrypto.createIdentity();
};

// SỬA LẠI HÀM NÀY VỚI TÊN ĐÚNG LÀ `publicKeyByPrivateKey`
export const getPublicKeyFromPrivate = (privateKey: string) => {
    // eth-crypto yêu cầu bỏ tiền tố '0x' khỏi private key
    return ethCrypto.publicKeyByPrivateKey(
        privateKey.startsWith('0x') ? privateKey.substring(2) : privateKey
    );
};

// Mã hóa tin nhắn bằng public key của người nhận
export const encryptMessage = async (publicKey: string, message: string) => {
    const encrypted = await ethCrypto.encryptWithPublicKey(
        publicKey.startsWith('0x') ? publicKey.substring(2) : publicKey, 
        message
    );
    return ethCrypto.cipher.stringify(encrypted);
};

// Giải mã tin nhắn bằng private key của mình
export const decryptMessage = async (privateKey: string, encryptedString: string) => {
    const encryptedObject = ethCrypto.cipher.parse(encryptedString);
    const decrypted = await ethCrypto.decryptWithPrivateKey(
        privateKey.startsWith('0x') ? privateKey.substring(2) : privateKey,
        encryptedObject
    );
    return decrypted;
};