// /app/api/image-proxy/route.ts
import { NextResponse } from 'next/server';
import { google } from 'googleapis';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const fileId = searchParams.get('fileId');

  if (!fileId) {
    return new NextResponse('Missing fileId parameter', { status: 400 });
  }

  const apiKey = process.env.GOOGLE_DRIVE_API_KEY;
  if (!apiKey) {
      return new NextResponse('Google Drive API key is not configured', { status: 500 });
  }

  try {
    const drive = google.drive({
      version: 'v3',
      auth: apiKey,
    });

    // Yêu cầu tải file, alt=media để lấy dữ liệu thô
    const fileResponse = await drive.files.get(
      { fileId: fileId, alt: 'media' },
      { responseType: 'arraybuffer' } // Yêu cầu trả về dạng buffer
    );
    
    // Lấy dữ liệu ảnh dạng Buffer
    const imageBuffer = Buffer.from(fileResponse.data as ArrayBuffer);

    // Trả về dữ liệu ảnh với đúng content type
    // Giả sử ảnh là jpeg, bạn có thể làm nó linh hoạt hơn nếu cần
    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });

  } catch (error) {
    console.error('Error fetching from Google Drive:', error);
    return new NextResponse('Failed to fetch image from Google Drive', { status: 502 });
  }
}