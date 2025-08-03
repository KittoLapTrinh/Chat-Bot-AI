'use client';
import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import remarkBreaks from 'remark-breaks';

// Cấu trúc dữ liệu mới
interface Dish {
  title: string;
  description: string;
  imageUrl: string | null;
}

interface StructuredAIResponse {
    intro: string;
    dishes: Dish[];
    outro: string;
}

interface MessageBubbleProps {
  content?: string; // Dành cho tin nhắn của người dùng
  structuredContent?: StructuredAIResponse; // Dành cho tin nhắn của AI
  isSender: boolean;
  imageUrls?: string[]; 
}

const getProxyImageUrl = (gdriveUrl: string | null): string | undefined => {
  if (!gdriveUrl || !gdriveUrl.includes('drive.google.com')) return undefined;
  const match = gdriveUrl.match(/file\/d\/([^/]+)/);
  if (match && match[1]) {
    return `/api/image-proxy?fileId=${match[1]}`;
  }
  return undefined;
};

// *** Quay lại phiên bản DishItem ĐƠN GIẢN NHẤT ***
const DishItem = ({ dish }: { dish: Dish }) => {
  const proxyImageSrc = getProxyImageUrl(dish.imageUrl);
  const handleOrderClick = () => alert(`Bạn đang chuẩn bị đặt món: ${dish.title}`);

  return (
    <div className="pt-3">
      {/* Cứ để ReactMarkdown xử lý tất cả */}
      <div className="prose prose-sm prose-invert max-w-none break-words [&_p]:my-0">
        <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>{dish.title}</ReactMarkdown>
      </div>
      
      {dish.description && (
        <div className="prose prose-sm prose-invert max-w-none break-words opacity-90 mt-1 [&_p]:my-0">
          <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>{dish.description}</ReactMarkdown>
        </div>
      )}

      {/* Ảnh và Nút không đổi */}
      {proxyImageSrc && (
        <div className="mt-2">
          <img src={proxyImageSrc} alt={`Hình ảnh cho ${dish.title}`} className="w-full h-auto rounded-lg" />
        </div>
      )}
      
      {proxyImageSrc && (
        <div className="mt-3">
          <button onClick={handleOrderClick} className="w-full bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded-lg transition-colors text-sm">
            Đặt món này
          </button>
        </div>
      )}
    </div>
  );
};

// *** MessageBubble cũng được đơn giản hóa ***
const MessageBubble = ({ content, structuredContent, isSender, imageUrls  }: MessageBubbleProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const bubbleClasses = isSender ? "bg-black/10 text-white self-end" : "bg-black/10 self-start";
  const wrapperClasses = isSender ? "justify-end" : "justify-start";

  const renderUserImages = () => {
    if (!imageUrls || imageUrls.length === 0) return null;
    return (
        <div className="mt-2 grid grid-cols-2 gap-2">
            {imageUrls.map((url, index) => (
                <a key={index} href={url} target="_blank" rel="noopener noreferrer">
                    <img src={url} alt={`User attachment ${index + 1}`} className="w-full h-auto rounded-lg object-cover"/>
                </a>
            ))}
        </div>
    );
  };

  if (content) {
    return (
      <div className={`flex w-full my-1 ${wrapperClasses}`}>
        <div className={`max-w-xs md:max-w-md lg:max-w-lg px-4 py-2 rounded-2xl shadow ${bubbleClasses}`}>
          <div className="prose prose-sm prose-invert max-w-none break-words [&_p]:my-0">
            {/* Thêm remarkBreaks ở đây */}
            <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>{content}</ReactMarkdown>
          </div>
        </div>
      </div>
    );
  }

  if (structuredContent) {
    const { intro, dishes, outro } = structuredContent;
    const firstDish = dishes?.[0];
    const remainingDishes = dishes?.slice(1) || [];

    return (
      <div className={`flex w-full my-1 ${wrapperClasses}`}>
        <div className={`max-w-xs md:max-w-md lg:max-w-lg px-4 py-2 rounded-2xl shadow ${bubbleClasses} flex flex-col`}>
          {/* Phần giới thiệu */}
          {intro && (
            <div className="prose prose-sm prose-invert max-w-none break-words [&_p]:my-0 pb-2">
              {/* Thêm remarkBreaks ở đây */}
              <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>{intro}</ReactMarkdown>
            </div>
          )}
          
          {/* Món ăn đầu tiên */}
          {firstDish && <div className={intro ? 'border-t border-white/20' : ''}><DishItem dish={firstDish} /></div>}

          {/* Các món ăn còn lại */}
          {isExpanded && remainingDishes.map((dish, index) => (
            <div key={index} className="mt-3 border-t border-white/20">
              <DishItem dish={dish} />
            </div>
          ))}
          
          {/* Nút Xem thêm */}
          {remainingDishes.length > 0 && (
            <div className="mt-3 pt-3 border-t border-white/20">
              <button onClick={() => setIsExpanded(!isExpanded)} className="w-full text-center text-blue-400 hover:text-blue-300 font-semibold text-sm">
                {isExpanded ? `Ẩn bớt` : `Xem thêm ${remainingDishes.length} món khác...`}
              </button>
            </div>
          )}

          {/* Phần kết */}
          {outro && (
            <div className={`prose prose-sm prose-invert max-w-none break-words [&_p]:my-0 pt-3 ${dishes.length > 0 ? 'border-t border-white/20' : ''} mt-3`}>
              {/* Thêm remarkBreaks ở đây */}
              <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>{outro}</ReactMarkdown>
            </div>
          )}
           {isSender && renderUserImages()} 
        </div>
      </div>
    );
  }

  return null;
};

export default MessageBubble;
