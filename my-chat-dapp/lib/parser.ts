// /lib/parser.ts

export interface Dish {
  title: string;
  description: string;
  imageUrl: string | null;
}

export interface StructuredAIResponse {
  intro: string;
  dishes: Dish[];
  outro: string;
}

export interface Attachments {
  images: string[];
  names: string[];
}

export function parseAIContent(
  text: string,
  attachments?: Attachments
): StructuredAIResponse {
  const cleanText = text.replace(/<think>[\s\S]*?<\/think>/, "").trim();
  const lines = cleanText.split("\n").filter((line) => line.trim() !== "");

  const structuredResponse: StructuredAIResponse = { intro: "", dishes: [], outro: "" };
  let currentDish: Dish | null = null;
  let isParsingDishes = false;

  const normalizeString = (str: string): string => {
    return str.toLowerCase().replace(/[^a-z0-9\sàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/g, "").trim();
  };

  for (const line of lines) {
    const trimmedLine = line.trim();
    // Chỉ nhận diện tiêu đề bằng "1. ", "2. ", v.v. để tăng độ chính xác
    const isDishTitle = /^\d+\.\s/.test(trimmedLine);

    if (isDishTitle) {
      isParsingDishes = true;
      if (currentDish) {
        structuredResponse.dishes.push(currentDish);
      }

      // *** LOGIC MỚI, THÔNG MINH HƠN BẮT ĐẦU TỪ ĐÂY ***
      
      // Tách dòng thành 2 phần bởi dấu "-" đầu tiên
      const parts = trimmedLine.split(/\s-\s(.*)/s);
      
      let title = parts[0];
      let description = parts.length > 1 ? parts[1] : "";

      // Dọn dẹp tiêu đề (bỏ số thứ tự)
      title = title.replace(/^\d+\.\s*/, "").trim();

      currentDish = {
        title: title,
        description: description,
        imageUrl: null,
      };

    } else {
      // Nếu dòng này không phải tiêu đề, nó thuộc về mô tả của món ăn hiện tại
      if (currentDish) {
        currentDish.description += (currentDish.description ? "\n" : "") + trimmedLine;
      } else if (!isParsingDishes) {
        structuredResponse.intro += (structuredResponse.intro ? "\n" : "") + trimmedLine;
      } else {
        structuredResponse.outro += (structuredResponse.outro ? "\n" : "") + trimmedLine;
      }
    }
  }

  if (currentDish) {
    structuredResponse.dishes.push(currentDish);
  }

  // Tách outro ra khỏi description của món ăn cuối cùng
  if (structuredResponse.dishes.length > 0) {
      const lastDish = structuredResponse.dishes[structuredResponse.dishes.length - 1];
      const outroKeywords = ["anh/chị thử xem", "anh/chị muốn thử", "em có thể tư vấn"];
      
      const lines = lastDish.description.split('\n');
      const outroStartIndex = lines.findIndex(line => outroKeywords.some(keyword => line.toLowerCase().includes(keyword)));

      if (outroStartIndex !== -1) {
          const descriptionLines = lines.slice(0, outroStartIndex);
          const outroLines = lines.slice(outroStartIndex);
          lastDish.description = descriptionLines.join('\n').trim();
          structuredResponse.outro = outroLines.join('\n').trim();
      }
  }


  // Logic ghép ảnh không đổi
  if (attachments && attachments.names && attachments.images && attachments.names.length === attachments.images.length) {
    const attachmentNames = attachments.names.map((name) => normalizeString(name));
    structuredResponse.dishes.forEach((dish) => {
      if (dish.imageUrl) return;
      const normalizedDishTitle = normalizeString(dish.title.replace(/\*/g, ''));
      const bestMatchIndex = attachmentNames.findIndex(
        (name) => normalizedDishTitle.includes(name) || name.includes(normalizedDishTitle)
      );
      if (bestMatchIndex !== -1) {
        dish.imageUrl = attachments.images[bestMatchIndex];
        attachmentNames[bestMatchIndex] = `__used_${Date.now()}_${Math.random()}__`;
      }
    });
  }

  if (structuredResponse.dishes.length === 0 && !isParsingDishes) {
    // Regex tìm URL ảnh (dạng Markdown hoặc URL trần)
    const imageRegex = /\[.*?\]\((https?:\/\/[^\s]+)\)|(https?:\/\/[^\s]+\.(?:jpg|jpeg|gif|png))/;
    const match = cleanText.match(imageRegex);
    
    let imageUrlFromText: string | null = null;
    if (match) {
      imageUrlFromText = match[1] || match[2] || null;
    }
    
    const imageUrlFromAttachments = attachments?.images?.[0] || null;
    const finalImageUrl = imageUrlFromText || imageUrlFromAttachments;
    
    // --- BẮT ĐẦU PHẦN SỬA LỖI ---

    // Dọn dẹp text để loại bỏ hoàn toàn dòng chứa link ảnh
    let finalText = cleanText;
    
    if (match) {
        // Regex mới: Tìm một câu hoặc mệnh đề kết thúc bằng dấu hai chấm (:) 
        // hoặc một số từ khóa nhất định, theo sau là khoảng trắng và link Markdown.
        // Ví dụ: "...link này ạ: \n[Link ảnh](...)"
        const sentenceWithLinkRegex = /([:,]|qua link này ạ|link sau đây|đây ạ|dưới đây)\s*\n?\[.*?\]\(https?:\/\/[^\s]+\)[\.]?/i;
        
        const sentenceMatch = cleanText.match(sentenceWithLinkRegex);

        if (sentenceMatch) {
            // Nếu tìm thấy cả câu dẫn, thay thế toàn bộ cụm đó
            finalText = cleanText.replace(sentenceWithLinkRegex, '').trim();
        } else {
            // Nếu không tìm thấy câu dẫn rõ ràng, chỉ thay thế link
            finalText = cleanText.replace(match[0], '').trim();
        }
    }
    
    // Dọn dẹp các khoảng trắng thừa do việc xóa dòng gây ra
    finalText = finalText.replace(/\n\s*\n/g, '\n'); // Thay thế nhiều dòng trống bằng một
    
    // --- KẾT THÚC PHẦN SỬA LỖI MỚI ---
    
    // Nếu có ảnh hoặc có text, tạo một "mục" duy nhất
    if (finalImageUrl || finalText) {
        structuredResponse.intro = finalText;
        if (finalImageUrl) {
            structuredResponse.dishes.push({
                title: '',
                description: '',
                imageUrl: finalImageUrl,
            });
        }
    }
  }
  // ======================================================================

  return structuredResponse;
}

// Hàm này có thể không cần nữa, nhưng cứ giữ lại
export function cleanupStructuredData(data: StructuredAIResponse): StructuredAIResponse {
  if (data && data.intro) {
    data.intro = data.intro.replace(/<think>[\s\S]*?<\/think>/, "").trim();
  }
  return data;
}