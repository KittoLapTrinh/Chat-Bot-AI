'use client';

import { useState, useEffect, useContext } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Web3Context } from '../contexts/Web3Provider';
// Đổi tên các hàm import cho đúng với file contracts.ts mới
import { getAllConversationIds, checkUserContract, createUserContract, startNewConversation, deleteConversation } from '../lib/contracts';
import PrivateKeyLogin from '../components/PrivateKeyLogin'; // <-- THAY THẾ
import ConversationSidebar from '../components/ConversationSidebar';
import ChatInterface from '../components/ChatInterface';
import HamburgerButton from '../components/HamburgerButton';

export default function Home() {
    const context = useContext(Web3Context);
    if (!context) return <div>Loading Context...</div>;

    // Lấy các hàm và state mới từ context
    const { account, isLoggedIn, isLoading: isAuthLoading, userChatManagerAddress, setUserChatManagerAddress, getReadOnlyWeb3, getWeb3WithSigner } = context;
    
    const [conversations, setConversations] = useState<string[]>([]);
    const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
    const [isDataLoading, setIsDataLoading] = useState(true);
    const [isActionLoading, setIsActionLoading] = useState(false); // State mới cho các hành động (tạo, xóa...)
    const [error, setError] = useState<string | null>(null);

    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    // useEffect để tải dữ liệu không thay đổi nhiều
    useEffect(() => {
        const fetchAllData = async () => {
            if (!isLoggedIn || !account) {
                setIsDataLoading(false);
                setUserChatManagerAddress(null); setConversations([]); setActiveConversationId(null);
                return;
            }
            setIsDataLoading(true); setError(null);
            try {
                const web3 = getReadOnlyWeb3();
                const managerAddr = await checkUserContract(web3, account);
                setUserChatManagerAddress(managerAddr);
                if (managerAddr) {
                    const ids = await getAllConversationIds(web3, managerAddr);
                    const stringIds = ids.filter(id => id && id.length > 0).reverse();
                    setConversations(stringIds);
                    if (stringIds.length > 0) {
                        setActiveConversationId(prevId => 
                            prevId && stringIds.includes(prevId) ? prevId : stringIds[0]
                        );
                    } else {
                        setActiveConversationId(null);
                    }
                }
            } catch (err: any) {
                setError(err.message); console.error("Failed to fetch on-chain data:", err);
            } finally {
                setIsDataLoading(false);
            }
        };
        fetchAllData();
    }, [isLoggedIn, account, setUserChatManagerAddress, getReadOnlyWeb3]);

    // Hàm tải lại danh sách cuộc trò chuyện
    const refreshConversations = async () => {
        if (!account || !userChatManagerAddress) return;
        const web3 = getReadOnlyWeb3();
        const ids = await getAllConversationIds(web3, userChatManagerAddress);
        setConversations(ids.filter(id => id && id.length > 0).reverse());
    }

    const handleNewConversation = async () => {
        const web3Signer = getWeb3WithSigner();
        if (!web3Signer || !account || !userChatManagerAddress) return alert("Account not ready.");
        
        setIsActionLoading(true); setError(null);
        const newId = `chat-${uuidv4().substring(0, 8)}`;
        try {
            await startNewConversation(web3Signer, account, userChatManagerAddress, newId);
            await refreshConversations(); // Tải lại danh sách
            setActiveConversationId(newId);
        } catch (err: any) { setError(err.message);
        } finally { setIsActionLoading(false); }
    };

    const handleDeleteConversation = async (idToDelete: string) => {
        const web3Signer = getWeb3WithSigner();
        if (!web3Signer || !account || !userChatManagerAddress) return alert("Account not ready.");
        if (!window.confirm(`Are you sure you want to delete "${idToDelete}"?`)) return;

        setIsActionLoading(true); setError(null);
        try {
            await deleteConversation(web3Signer, account, userChatManagerAddress, idToDelete);
            const web3 = getReadOnlyWeb3(); // dùng readonly để tải lại
            const ids = await getAllConversationIds(web3, userChatManagerAddress);
            const stringIds = ids.filter(id => id && id.length > 0).reverse();
            setConversations(stringIds);
            if(activeConversationId === idToDelete) {
                setActiveConversationId(stringIds.length > 0 ? stringIds[0] : null);
            }
        } catch (err: any) { setError(err.message);
        } finally { setIsActionLoading(false); }
    };

    const handleCreateContract = async () => {
        const web3Signer = getWeb3WithSigner();
        if (!web3Signer || !account) return alert("Please log in first.");
        
        setIsActionLoading(true); setError(null);
        try {
            await createUserContract(web3Signer, account);
            alert("Chat account created successfully! It may take a moment to update.");
            // Sau khi tạo, gọi lại hàm để tải lại toàn bộ dữ liệu
            const managerAddr = await checkUserContract(getReadOnlyWeb3(), account);
            setUserChatManagerAddress(managerAddr);
        } catch (err: any) { setError(err.message);
        } finally { setIsActionLoading(false); }
    };

    const renderContent = () => {
        if (isAuthLoading) {
            return <p className="mt-8 text-gray-400 animate-pulse">Initializing...</p>;
        }
        if (!isLoggedIn) {
            return <p className="mt-8 text-gray-400">Please log in with your private key to start.</p>;
        }
        if (isDataLoading) {
            return <p className="mt-8 text-gray-400 animate-pulse">Loading on-chain data...</p>;
        }
        if (userChatManagerAddress) {
            return (
                <div 
                    className="flex w-full h-[calc(100vh-8rem)] max-w-7xl mt-4 
                               bg-black/5 backdrop-blur-xl border border-white/10 
                               rounded-2xl shadow-2xl overflow-hidden"
                >
                    <ConversationSidebar
                        conversations={conversations}
                        activeConversationId={activeConversationId}
                        onSelectConversation={setActiveConversationId}
                        onNewConversation={handleNewConversation}
                        onDeleteConversation={handleDeleteConversation}
                        isLoading={isActionLoading} // Sidebar bị disable khi đang có action
                        isOpen={isSidebarOpen}
                        onClose={() => setIsSidebarOpen(false)}
                    />
                    <div className="flex-1 flex flex-col p-4">
                        <ChatInterface 
                            key={activeConversationId}
                            activeConversationId={activeConversationId}
                            onMessageSent={refreshConversations} // Callback để tải lại khi cần
                        />
                    </div>
                </div>
            );
        }
        return (
            <div className="mt-8 text-center p-8 border border-dashed rounded-lg">
                <p className="mb-4">You don't have a chat account yet.</p>
                <button
                    onClick={handleCreateContract}
                    disabled={isActionLoading}
                    className="bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded disabled:bg-gray-500"
                >
                    {isActionLoading ? "Creating..." : "Create Chat Account"}
                </button>
            </div>
        );
    };

    return (
        <main className="flex min-h-screen flex-col items-center p-4 md:p-8 text-white bg-cover bg-center bg-fixed" style={{ backgroundImage: "url('/background.jpg')" }}>
            <div className="w-full max-w-7xl flex justify-between items-center mb-4 relative">
                <div className="flex items-center gap-4">
                    {/* Nút Hamburger chỉ hiển thị trên mobile */}
                    {isLoggedIn && userChatManagerAddress && (
                         <HamburgerButton 
                            isOpen={isSidebarOpen} 
                            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                            className="md:hidden"
                        />
                    )}
                    <h1 className="text-2xl md:text-4xl font-bold">On-Chain AI Chat</h1>
                </div>
                <div className="absolute top-1/2 right-0 -translate-y-1/2 z-10">
                   <PrivateKeyLogin />
                </div>
            </div>
            {error && (
                <div className="w-full max-w-7xl bg-red-800 text-red-100 p-3 rounded-md mb-4 text-center">
                    Error: {error}
                </div>
            )}
            {renderContent()}
        </main>
    );
}