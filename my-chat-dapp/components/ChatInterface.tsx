'use client';

import { useState, useEffect, useContext, useRef, useCallback } from 'react';
import axios from 'axios';
import { Web3Context } from '../contexts/Web3Provider';
import { fetchHistory, sendMessage } from '../lib/contracts';
import { encryptMessage, decryptMessage } from '../lib/encryption';
import MessageBubble from './MessageBubble';
import { StructuredAIResponse } from '../lib/parser';

// --- INTERFACES ---
interface Message { 
  sender: string; 
  id: number; 
  content?: string; 
  structuredContent?: StructuredAIResponse;
  imageUrls?: string[];
}

interface ChatInterfaceProps { 
    activeConversationId: string | null; 
    onMessageSent: () => void;
}

// **SỬA LỖI 4: Định nghĩa một kiểu dữ liệu cho tin nhắn trả về từ Smart Contract**
interface SmartContractMessage {
    sender: string;
    timestamp: string | number;
    content: string;
    imageUrls: string[];
}

// --- COMPONENT CON ---
const QUICK_SUGGESTIONS = [ "Món ngon nhất hôm nay 🌟", "Danh sách nước giải khát 🍹", "Combo & Khuyến Mãi 💰", "Ăn Gì Lành Mạnh 💪", "Món Ra Nhanh Nhất 🚀" ];
const AILoadingBubble = ({ timer }: { timer: number }) => ( <div className="flex w-full my-1 justify-start"> <div className="max-w-xs md:max-w-md lg:max-w-lg px-4 py-3 rounded-2xl shadow bg-gray-700 text-gray-200 flex items-center space-x-3"> <div className="flex items-center space-x-1"> <span className="w-2 h-2 bg-gray-400 rounded-full animate-pulse"></span> <span className="w-2 h-2 bg-gray-400 rounded-full animate-pulse [animation-delay:0.2s]"></span> <span className="w-2 h-2 bg-gray-400 rounded-full animate-pulse [animation-delay:0.4s]"></span> </div> <span className="text-sm text-gray-400 font-mono"> AI is thinking... ({timer}s) </span> </div> </div> );
const CameraIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg> );
const CloseIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg> );

const ChatInterface = ({ activeConversationId, onMessageSent }: ChatInterfaceProps) => {
    const context = useContext(Web3Context);
    if (!context) return null;

    const { account, userKeys, getReadOnlyWeb3, getWeb3WithSigner, userChatManagerAddress } = context;
    const [messages, setMessages] = useState<Message[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [isFetchingHistory, setIsFetchingHistory] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [isWaitingForAI, setIsWaitingForAI] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const chatContainerRef = useRef<HTMLDivElement>(null);
    const formRef = useRef<HTMLFormElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [aiThinkingTimer, setAiThinkingTimer] = useState(0);
    const [hasInteracted, setHasInteracted] = useState(false);

    const [imageToUpload, setImageToUpload] = useState<File | null>(null);
    const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    // ** SỬA LỖI 1: Xử lý `historyFromChain` một cách an toàn **
    const refreshChat = useCallback(async (conversationId: string) => {
        if (!userChatManagerAddress || !userKeys || !account) return;
        setIsFetchingHistory(true); setError(null);
        try {
            const web3 = getReadOnlyWeb3();
            const historyFromChain = await fetchHistory(web3, userChatManagerAddress, conversationId, 1, 100);

            if (!Array.isArray(historyFromChain)) {
                setMessages([]); return;
            }
            
            const decryptedMessages: Message[] = [];
            // ** SỬA LỖI 4: Ép kiểu `msg` **
            for (const [index, unknownMsg] of historyFromChain.entries()) {
                const msg = unknownMsg as SmartContractMessage;
                try {
                    const senderAddress = String(msg.sender);
                    const isAIMessage = senderAddress.toLowerCase() !== account.toLowerCase();
                    const decryptedString = await decryptMessage(userKeys.privateKey, String(msg.content));
                    
                    let structuredContent: StructuredAIResponse | undefined;
                    let plainContent: string | undefined;

                    if (isAIMessage) {
                        try { structuredContent = JSON.parse(decryptedString); } 
                        catch (e) { plainContent = decryptedString; structuredContent = undefined; }
                    } else { plainContent = decryptedString; }

                    decryptedMessages.push({
                        sender: senderAddress,
                        id: Number(msg.timestamp) || index,
                        content: plainContent,
                        structuredContent: structuredContent,
                        imageUrls: msg.imageUrls || [],
                    });
                } catch (e) { console.warn("Could not decrypt a message.", e); }
            }
            setMessages(decryptedMessages);
        } catch (err: any) { setError("Failed to load chat history: " + err.message);
        } finally { setIsFetchingHistory(false); }
    }, [userChatManagerAddress, userKeys, account, getReadOnlyWeb3]);

    useEffect(() => { if (activeConversationId) { refreshChat(activeConversationId); setHasInteracted(false); } else { setMessages([]); } }, [activeConversationId, refreshChat]);
    useEffect(() => { if (chatContainerRef.current) { chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight; } }, [messages]);
    useEffect(() => { let interval: NodeJS.Timeout; if (isWaitingForAI) { setAiThinkingTimer(0); interval = setInterval(() => { setAiThinkingTimer(prev => prev + 1); }, 1000); } return () => { if (interval) clearInterval(interval); }; }, [isWaitingForAI]);

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setImageToUpload(file);
            setImagePreviewUrl(URL.createObjectURL(file));
            e.target.value = '';
        }
    };

    // ** SỬA LỖI 2: Loại bỏ header `Content-Type` **
    const uploadToIpfs = async (file: File): Promise<string | null> => {
        setIsUploading(true);
        setError(null);
        try {
            const formData = new FormData();
            formData.append("file", file, file.name);
            const res = await axios.post("https://api.pinata.cloud/pinning/pinFileToIPFS", formData, {
                headers: { 'Authorization': `Bearer ${process.env.NEXT_PUBLIC_PINATA_JWT}` }
            });
            if (res.data.IpfsHash) return `https://gateway.pinata.cloud/ipfs/${res.data.IpfsHash}`;
            return null;
        } catch (error) {
            console.error("Error uploading to IPFS:", error);
            setError("Image upload failed.");
            return null;
        } finally { setIsUploading(false); }
    };

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        const web3Signer = getWeb3WithSigner();
        if ((!newMessage.trim() && !imageToUpload) || !activeConversationId || !web3Signer || !userKeys || !account || !userChatManagerAddress) {
            return alert("Message is empty or data is not ready.");
        }
        setHasInteracted(true); setIsSending(true); setError(null);
        const messageToSend = newMessage;
        setNewMessage('');
        try {
            let finalImageUrl: string | null = null;
            if (imageToUpload) {
                finalImageUrl = await uploadToIpfs(imageToUpload);
                if (!finalImageUrl) throw new Error("Image upload failed. Please try again.");
            }
            const imageUrlsToSend = finalImageUrl ? [finalImageUrl] : [];
            const tempUserMessage: Message = { sender: account, content: messageToSend, id: Date.now(), imageUrls: imageUrlsToSend };
            setMessages(prev => [...prev, tempUserMessage]);
            const encryptedContent = await encryptMessage(userKeys.publicKey, messageToSend);
            await sendMessage(web3Signer, account, userChatManagerAddress, activeConversationId, encryptedContent, imageUrlsToSend);
            setImageToUpload(null); setImagePreviewUrl(null);
            onMessageSent();
            setIsWaitingForAI(true);
            const historyForAI = [...messages, tempUserMessage].map(msg => {
                const role = msg.sender.toLowerCase() === account.toLowerCase() ? "user" : "assistant";
                let content;
                if (role === 'user') { content = msg.content; } 
                else {
                    if (msg.structuredContent) { content = [ msg.structuredContent.intro, ...msg.structuredContent.dishes.map(d => `${d.title}\n${d.description}`), msg.structuredContent.outro ].filter(Boolean).join('\n\n'); } 
                    else { content = "AI response"; }
                }
                return { role, content: content || "" };
            });
            const aiApiResponse = await fetch('/api/ai-response', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userManagerAddress: userChatManagerAddress, userPublicKey: userKeys.publicKey, history: historyForAI, conversationId: activeConversationId, }), });
            setIsWaitingForAI(false);
            if (!aiApiResponse.ok) { const errorData = await aiApiResponse.json(); throw new Error(errorData.details || `AI server failed`); }
            const { data } = await aiApiResponse.json();
            const aiAddress = process.env.NEXT_PUBLIC_AI_ADDRESS || '0x...';
            const newAIMessage: Message = { sender: aiAddress, id: Date.now() + 1, content: undefined, structuredContent: data };
            setMessages(prev => [...prev, newAIMessage]);
        } catch (err: any) {
            setError(`Error: ${err.message}`);
            setIsWaitingForAI(false);
            if (activeConversationId) refreshChat(activeConversationId);
        } finally { setIsSending(false); }
    };
    
    const handleSuggestionClick = (suggestion: string) => {
        if (isSending || isWaitingForAI || isUploading) return;
        setHasInteracted(true);
        setNewMessage(suggestion);
        setTimeout(() => { formRef.current?.requestSubmit(); }, 50);
    };

    if (!activeConversationId) { return <div className="flex-1 flex items-center justify-center"><p className="text-gray-400">Select or start a new conversation.</p></div>; }
    
    const showSuggestions = messages.length === 0 || (messages.length > 0 && messages[messages.length - 1].sender.toLowerCase() !== account?.toLowerCase());

    // --- PHẦN JSX (GIAO DIỆN) KHÔNG THAY ĐỔI ---
    return (
        <div className="flex flex-col w-full h-full">
            <div ref={chatContainerRef} className="flex-1 p-4 space-y-2 overflow-y-auto">
                {isFetchingHistory && <div className="text-center text-gray-400">Loading history...</div>}
                {messages.map((msg) => (
                    <MessageBubble key={msg.id} isSender={msg.sender.toLowerCase() === account?.toLowerCase()} content={msg.content} structuredContent={msg.structuredContent} imageUrls={msg.imageUrls} />
                ))}
                {isWaitingForAI && <AILoadingBubble timer={aiThinkingTimer} />}
            </div>
            <div className="p-4 border-t border-gray-700">
                {imagePreviewUrl && (
                    <div className="mb-3 w-fit relative">
                        <img src={imagePreviewUrl} alt="Preview" className="h-24 w-24 object-cover rounded-lg" />
                        <button onClick={() => { setImageToUpload(null); setImagePreviewUrl(null); }} className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full p-0.5 flex items-center justify-center">
                            <CloseIcon />
                        </button>
                    </div>
                )}
                {showSuggestions && !hasInteracted && !isSending && !isWaitingForAI && !isUploading && (
                    <div className="flex flex-wrap gap-2 mb-3">
                        {QUICK_SUGGESTIONS.map((suggestion, index) => (
                            <button key={index} onClick={() => handleSuggestionClick(suggestion)} className="px-3 py-1.5 bg-gray-700 text-gray-200 text-sm rounded-full hover:bg-gray-600 transition-colors">
                                {suggestion}
                            </button>
                        ))}
                    </div>
                )}
                <form ref={formRef} onSubmit={handleSendMessage} className="flex items-center gap-4">
                    <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploading || isSending} className="text-gray-400 hover:text-white transition-colors"> <CameraIcon /> </button>
                    <input type="file" ref={fileInputRef} onChange={handleImageChange} className="hidden" accept="image/*" />
                    <input type="text" value={newMessage} onChange={(e) => setNewMessage(e.target.value)} placeholder="Type a message or attach an image..." className="flex-1 px-4 py-2 bg-gray-700 border border-gray-600 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 text-white disabled:opacity-50" disabled={isSending || isWaitingForAI || isUploading} />
                    <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-full disabled:bg-gray-500" disabled={isSending || isWaitingForAI || isUploading || (!newMessage.trim() && !imageToUpload)}> Send </button>
                </form>
                <div className="pt-2 text-center text-xs text-gray-400 h-4">
                    {isUploading && <span>Uploading image to IPFS...</span>}
                    {isSending && <span>Sending to blockchain...</span>}
                    {error && <span className="text-red-500">{error}</span>}
                </div>
            </div>
        </div>
    );
};

export default ChatInterface;