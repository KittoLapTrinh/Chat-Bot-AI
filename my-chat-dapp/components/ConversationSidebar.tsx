// /components/ConversationSidebar.tsx (CODE ĐỂ TẠO FILE MỚI)
'use client';

// Props mà component này sẽ nhận từ cha (là page.tsx)
interface ConversationSidebarProps {
  conversations: string[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  isLoading: boolean;
  isOpen: boolean; // Prop mới: Trạng thái mở/đóng
  onClose: () => void;
}

const TrashIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
);

const CloseIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const ConversationSidebar = ({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  isLoading,
  isOpen,
  onClose,
}: ConversationSidebarProps) => {

  const handleDeleteClick = (e: React.MouseEvent, id: string) => {
      e.stopPropagation(); // Ngăn việc chọn cuộc trò chuyện khi nhấn nút xóa
      onDeleteConversation(id);
  };

  const handleSelectConversation = (id: string) => {
    onSelectConversation(id);
    onClose(); // Tự động đóng sidebar sau khi chọn một cuộc trò chuyện
  };

  return (
    <>
      {/* Lớp phủ (Overlay) - chỉ hiển thị trên mobile khi sidebar mở */}
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-black bg-opacity-50 z-30 transition-opacity md:hidden ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Khung chính của sidebar */}
      <div
                className={`flex flex-col w-64 h-full p-4 

                            bg-gray-900/50 backdrop-blur-xl border-r border-white/10
                            

                            fixed top-0 left-0 z-40 h-screen transition-transform duration-300 ease-in-out
                            md:relative md:translate-x-0 md:h-full
                            ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
            >
        <div className="flex justify-between items-center mb-4 md:hidden">
            <h2 className="text-lg font-bold text-white">History</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-white">
                <CloseIcon />
            </button>
        </div>
      
        <button
          onClick={onNewConversation}
          disabled={isLoading}
          className="w-full px-4 py-2 mb-4 text-white bg-blue-600/70 hover:bg-blue-600 rounded-lg disabled:bg-gray-500/50 transition-colors font-semibold"
        >
          ＋ New Chat
        </button>

        <div className="flex-1 overflow-y-auto space-y-2">
          {isLoading && conversations.length === 0 && (
            <div className="space-y-2 mt-2">
              <div className="h-8 bg-gray-800 rounded-md animate-pulse"></div>
              <div className="h-8 bg-gray-800 rounded-md animate-pulse"></div>
              <div className="h-8 bg-gray-800 rounded-md animate-pulse"></div>
            </div>
          )}

          {conversations.map((id) => (
            <div key={id} className="relative group">
              <button
                onClick={() => handleSelectConversation(id)}
                className={`w-full text-left px-3 py-2 text-sm rounded-md truncate transition-colors ${
                  activeConversationId === id
                    ? 'bg-gray-700 text-white font-medium'
                    : 'text-gray-300 hover:bg-gray-800'
                }`}
              >
                {id}
              </button>
              <button 
                onClick={(e) => handleDeleteClick(e, id)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-500 hover:text-red-400 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                title="Delete Conversation"
              >
                <TrashIcon />
              </button>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};

export default ConversationSidebar;