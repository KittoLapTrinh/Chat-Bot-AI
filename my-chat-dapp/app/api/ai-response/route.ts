// /app/api/ai-response/route.ts

import { NextResponse } from "next/server";
import Web3 from "web3";
import { USER_CHAT_MANAGER_ABI } from "../../../lib/constants";
import { encryptMessage } from "../../../lib/encryption";
// Import hàm parser từ file chung đã tạo
import { parseAIContent, Attachments } from "../../../lib/parser";

export async function POST(request: Request) {
  const { userManagerAddress, userPublicKey, history, conversationId } =
    await request.json();

  if (
    !userManagerAddress ||
    !userPublicKey ||
    !history ||
    !Array.isArray(history) ||
    history.length === 0 ||
    !conversationId
  ) {
    return NextResponse.json(
      { error: "Missing or invalid parameters." },
      { status: 400 }
    );
  }

  let structuredData;

  try {
    // --- Phần gọi AI và parse dữ liệu ---
    console.log("[AI-Response] Bước 1: Bắt đầu gọi đến Server AI...");
    const aiApiUrl = process.env.AI_API_URL;
    if (!aiApiUrl) {
      throw new Error("AI_API_URL is not configured.");
    }

    const requestBody = {
      conversation_id: conversationId,
      topic: "general_chat",
      messages: history,
      temperature: 0.7,
      max_tokens: 2048,
    };

    // --- LOG 1: LOG REQUEST BODY ---
    console.log("--- 📤 Sending Request to AI Server ---");
    console.log(`URL: ${aiApiUrl}`);
    console.log("Request Body:", JSON.stringify(requestBody, null, 2));
    console.log("--------------------------------------");

    const AI_REQUEST_TIMEOUT = 60000 * 10; 

    // 2. Tạo một AbortController
    const controller = new AbortController();
    const signal = controller.signal;

    // 3. Tạo một timer. Nếu hết giờ, nó sẽ hủy request.
    const timeoutId = setTimeout(() => {
        console.error(`[AI-Response] 🔴 TIMEOUT: AI server did not respond within ${AI_REQUEST_TIMEOUT / 1000} seconds.`);
        controller.abort();
    }, AI_REQUEST_TIMEOUT);

    let aiApiResponse;
    try {
        // 4. Gửi request fetch với `signal`
        aiApiResponse = await fetch(aiApiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "ngrok-skip-browser-warning": "true",
          },
          body: JSON.stringify(requestBody),
          signal: signal, // <-- Gắn signal vào request
        });
    } finally {
        // 5. Dù thành công hay thất bại, hãy hủy timer để tránh rò rỉ bộ nhớ
        clearTimeout(timeoutId);
    }

    if (!aiApiResponse.ok) {
      const errorText = await aiApiResponse.text();
      console.error("--- ❌ Received ERROR Response from AI Server ---");
      console.error(`Status: ${aiApiResponse.status} ${aiApiResponse.statusText}`);
      console.error("Response Body (Raw Text):");
      console.error(errorText);
      console.error("-------------------------------------------------");
      throw new Error(`AI API request failed with status ${aiApiResponse.status}.`);
    }

    const responseData = await aiApiResponse.json();
    console.log("--- ✅ Received SUCCESS Response from AI Server ---");
    console.log(JSON.stringify(responseData, null, 2));
    console.log("-------------------------------------------------");

    const aiMessageContent = responseData.choices?.[0]?.message?.content || "";
    if (!aiMessageContent) {
      throw new Error("AI did not return any message content.");
    }

    const attachments: Attachments | undefined = responseData.attachments;
    structuredData = parseAIContent(aiMessageContent, attachments);

  } catch (error: any) {
    console.error("🔴 [AI-Response] LỖI ở bước gọi AI:", error);
    return NextResponse.json(
      { error: "Failed to process AI response.", details: error.message },
      { status: 500 }
    );
  }

  // --- PHẦN BLOCKCHAIN (THAY ĐỔI QUAN TRỌNG) ---
  try {
    console.log("[AI-Response] Bước 2: Chuẩn bị dữ liệu để gửi on-chain...");

    // 1. Chuyển object structuredData thành chuỗi JSON.
    const contentToStore = JSON.stringify(structuredData);

    // 2. Mã hóa chuỗi JSON này. Đây là dữ liệu sẽ được lưu.
    const encryptedContentForChain = await encryptMessage(userPublicKey, contentToStore);

    const rpcUrl = process.env.RPC_URL;
    const aiPrivateKey = process.env.AI_PRIVATE_KEY;
    if (!rpcUrl || !aiPrivateKey) {
      throw new Error("Server environment variables are not set.");
    }

    const web3 = new Web3(rpcUrl);
    const conversationIdBytes32 = web3.utils.padRight(
      web3.utils.utf8ToHex(conversationId),
      64
    );
    const aiAccount = web3.eth.accounts.privateKeyToAccount(
      "0x" + aiPrivateKey.replace("0x", "")
    );
    web3.eth.accounts.wallet.add(aiAccount);

    const userManagerContract = new web3.eth.Contract(
      USER_CHAT_MANAGER_ABI,
      userManagerAddress
    );

    // 3. Lấy URL ảnh trực tiếp từ structuredData đã được parse.
    const imageUrlsForChain = structuredData.dishes
      .map((d) => d.imageUrl)
      .filter((url): url is string => !!url);

    console.log(`[AI-Response] Bắt đầu gửi giao dịch từ AI: ${aiAccount.address}`);
    
    const tx = await userManagerContract.methods
      .receiveAIMessage(
        conversationIdBytes32,
        encryptedContentForChain, // Gửi chuỗi JSON đã mã hóa
        imageUrlsForChain
      )
      .send({
        from: aiAccount.address,
        gas: "5000000",
      });

    console.log(`AI response transaction sent! Tx hash: ${tx.transactionHash}`);

    // 4. Trả về object structuredData nguyên vẹn cho client.
    return NextResponse.json({
      success: true,
      txHash: tx.transactionHash,
      data: structuredData,
    });

  } catch (error: any) {
    console.error("🔴 [AI-Response] LỖI ở bước gửi giao dịch on-chain:", error);
    return NextResponse.json(
      {
        error: "Failed to send AI response to blockchain.",
        details: error.message,
      },
      { status: 500 }
    );
  }
}