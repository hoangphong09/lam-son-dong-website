import type { PostType } from '../src/types';

export interface DefaultBotTopic {
  topic: string;
  post_type: PostType;
  category: string;
  keywords: string[];
  priority?: number;
}

/**
 * Chủ đề khởi tạo cho bot: kiến thức / cẩm nang "evergreen" (không phải tin sự kiện của công ty,
 * vì bot không được bịa sự kiện). Admin có thể thêm chủ đề tin tức thật kèm ghi chú dữ kiện.
 */
export const DEFAULT_BOT_TOPICS: DefaultBotTopic[] = [
  {
    topic: 'Checklist an ninh ca đêm cho nhà máy và kho bãi: 10 điểm kiểm tra bắt buộc',
    post_type: 'research',
    category: 'Cẩm nang An ninh',
    keywords: ['an ninh ca đêm', 'bảo vệ nhà máy', 'kho bãi'],
    priority: 10,
  },
  {
    topic: 'Cách lựa chọn công ty dịch vụ bảo vệ uy tín: giấy phép, hợp đồng và cam kết bồi thường',
    post_type: 'research',
    category: 'Nghiên cứu & Báo cáo',
    keywords: ['dịch vụ bảo vệ', 'hợp đồng bảo vệ', 'giấy phép ANTT'],
    priority: 9,
  },
  {
    topic: 'Kỹ năng thoát hiểm khi cháy chung cư cao tầng cho cư dân và ban quản lý',
    post_type: 'research',
    category: 'Cẩm nang PCCC',
    keywords: ['PCCC', 'thoát hiểm', 'chung cư'],
    priority: 8,
  },
  {
    topic: 'Phòng chống trộm cắp và thất thoát hàng hóa tại cửa hàng bán lẻ, siêu thị',
    post_type: 'research',
    category: 'Cảnh báo An ninh',
    keywords: ['chống thất thoát', 'bán lẻ', 'siêu thị'],
    priority: 7,
  },
  {
    topic: 'Vai trò của nhân viên bảo vệ trong công tác PCCC tại tòa nhà văn phòng',
    post_type: 'research',
    category: 'Cẩm nang PCCC',
    keywords: ['bảo vệ tòa nhà', 'PCCC', 'văn phòng'],
    priority: 6,
  },
  {
    topic: 'Ứng dụng camera AI và tuần tra GPS trong quản lý an ninh doanh nghiệp',
    post_type: 'research',
    category: 'An ninh công nghệ 4.0',
    keywords: ['camera AI', 'Smart Patrol', 'an ninh 4.0'],
    priority: 5,
  },
  {
    topic: 'Quy trình bảo vệ an ninh trật tự cho sự kiện, hội nghị đông người',
    post_type: 'research',
    category: 'Cẩm nang An ninh',
    keywords: ['bảo vệ sự kiện', 'hội nghị', 'kiểm soát đám đông'],
    priority: 4,
  },
  {
    topic: 'Những dấu hiệu lừa đảo, đột nhập phổ biến dịp cuối năm và cách phòng ngừa',
    post_type: 'research',
    category: 'Cảnh báo An ninh',
    keywords: ['cảnh báo an ninh', 'đột nhập', 'cuối năm'],
    priority: 3,
  },
  {
    topic: 'Tiêu chuẩn tác phong, giao tiếp của nhân viên bảo vệ tại tòa nhà hạng A',
    post_type: 'research',
    category: 'Huấn luyện & Đào tạo',
    keywords: ['tác phong bảo vệ', 'đào tạo', 'tòa nhà hạng A'],
    priority: 2,
  },
  {
    topic: 'Bảo vệ công trình xây dựng: kiểm soát vật tư, máy móc và an toàn lao động',
    post_type: 'research',
    category: 'Cẩm nang An ninh',
    keywords: ['bảo vệ công trình', 'vật tư', 'an toàn lao động'],
    priority: 1,
  },
];
