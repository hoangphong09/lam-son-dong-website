/**
 * Dữ liệu mặc định của CMS.
 * - FE dùng làm fallback khi chưa kết nối được database.
 * - scripts/generate-seed.ts dùng để sinh supabase/seed.sql, nên dữ liệu seed luôn khớp với FE.
 * File này KHÔNG được import bất kỳ thứ gì phụ thuộc trình duyệt / import.meta.env.
 */
import type { BreakingNewsItem, StatMetric, QuoteOption, RecruitmentPosition } from '../types';

// Initial Breaking News for fallback
export const INITIAL_BREAKING_NEWS: BreakingNewsItem[] = [
  {
    id: 1,
    title: 'Lâm Sơn Động vinh dự đón nhận bằng khen Doanh nghiệp đạt chuẩn Quốc Gia',
    link: '',
    is_active: true,
    display_order: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    title: 'Triển khai thành công phương án bảo vệ an ninh trật tự Hội nghị doanh nghiệp quận Long Biên',
    link: '',
    is_active: true,
    display_order: 2,
    created_at: new Date().toISOString(),
  },
  {
    id: 3,
    title: 'Lâm Sơn Động tổ chức diễn tập PCCC, bồi dưỡng nghiệp vụ Quý 4/2026',
    link: '',
    is_active: true,
    display_order: 3,
    created_at: new Date().toISOString(),
  },
  {
    id: 4,
    title: 'Mở rộng hệ thống Trung tâm phản ứng nhanh cơ động tại các cứ điểm quan trọng',
    link: '',
    is_active: true,
    display_order: 4,
    created_at: new Date().toISOString(),
  },
];

// Initial stats for fallback
export const INITIAL_STATS: StatMetric[] = [
  {
    id: 1,
    title: 'Nhân sự bảo vệ & Vệ sĩ',
    numeric_value: '500',
    unit: '+',
    suffix: '+',
    description: 'Huấn luyện võ thuật, nghiệp vụ, pháp luật định kỳ',
    display_order: 1,
    is_active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    title: 'Mục tiêu trọng điểm bảo vệ',
    numeric_value: '150',
    unit: '+',
    suffix: '+',
    description: 'KCN, Cao ốc, Ngân hàng, Bệnh viện, Nhà máy 24/7',
    display_order: 2,
    is_active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 3,
    title: 'Chứng chỉ PCCC & Võ thuật',
    numeric_value: '100',
    unit: '%',
    suffix: '%',
    description: 'Được cấp chứng chỉ hành nghề chính quy bởi Bộ Công An',
    display_order: 3,
    is_active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 4,
    title: 'Tỉnh thành phủ sóng',
    numeric_value: '28',
    unit: '+',
    suffix: '+',
    description: 'Đội cơ động phản ứng nhanh có mặt trong 15 phút',
    display_order: 4,
    is_active: true,
    created_at: new Date().toISOString(),
  },
];

// Initial recruitment job positions for fallback
export const INITIAL_RECRUITMENT_POSITIONS: RecruitmentPosition[] = [
  {
    id: 1,
    title: 'Nhân Viên An Ninh / Bảo Vệ Mục Tiêu KCN & Tòa Nhà',
    slug: 'nhan-vien-an-ninh-bao-ve-muc-tieu',
    badge: 'Tuyển liên tục',
    salary_range: '7.500.000 - 10.000.000 VNĐ',
    quantity: '50 người',
    location: 'Hà Nội, Bắc Ninh, Hưng Yên, Hải Phòng',
    work_type: 'Xoay ca 8h - 12h / Ngày hoặc Đêm',
    description: 'Tuần tra canh gác và duy trì an ninh trật tự tại các mục tiêu trọng điểm (nhà máy FDI, cao ốc văn phòng, đại sứ quán, khu đô thị). Kiểm soát luồng người và phương tiện ra vào mục tiêu, xử lý sự cố an ninh và PCCC theo đúng quy trình nghiệp vụ.',
    requirements: 'Nam từ 18 - 50 tuổi, chiều cao từ 1m65, cân nặng từ 55kg. Nữ từ 18 - 40 tuổi, chiều cao từ 1m55, cân nặng từ 48kg. Lý lịch trong sạch, không tiền án tiền sự, không hình xăm lộ. Sức khỏe tốt, ưu tiên bộ đội xuất ngũ hoặc đã có kinh nghiệm bảo vệ.',
    benefits: 'Cung cấp chỗ ở miễn phí 100% tại mục tiêu hoặc ký túc xá công ty. Tham gia đầy đủ BHXH, BHYT, BHTN theo luật lao động. Thưởng lễ, tết, lương tháng 13 và chế độ khen thưởng đột xuất khi lập thành tích xuất sắc. Được đào tạo võ thuật, nghiệp vụ PCCC và cấp chứng chỉ hành nghề miễn phí.',
    deadline: 'Tuyển liên tục trong tháng',
    is_active: true,
    display_order: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    title: 'Đội Trưởng Cơ Động & Vệ Sĩ VIP Yếu Nhân',
    slug: 'doi-truong-co-dong-ve-si-vip',
    badge: 'Ưu tiên đặc nhiệm',
    salary_range: '12.000.000 - 18.000.000 VNĐ',
    quantity: '15 người',
    location: 'Hà Nội & Công tác ngoại tỉnh',
    work_type: 'Theo hợp đồng sự kiện & Hộ tống VIP',
    description: 'Thực hiện nhiệm vụ bảo vệ yếu nhân, áp tải hàng hóa đặc biệt, tuần tra cơ động xử lý tình huống khẩn cấp tại các mục tiêu có nguy cơ cao. Chỉ huy đội hình phản ứng nhanh khi có tình huống phức tạp.',
    requirements: 'Nam tuổi từ 22 - 40, cao từ 1m72 trở lên, thể lực xuất sắc. Bắt buộc có chứng chỉ võ thuật (Lâm Sơn Động, Karate, Taekwondo, Cổ truyền) hoặc xuất thân từ lực lượng Cảnh sát cơ động, Quân đội đặc nhiệm. Có bằng lái xe B2 trở lên là lợi thế lớn.',
    benefits: 'Mức lương cao theo năng lực thực chiến và phụ cấp công tác đặc biệt. Trang bị đầy đủ công cụ hỗ trợ hiện đại theo chuẩn Bộ Công An. Bảo hiểm tai nạn rủi ro mức cao 24/24. Cơ hội thăng tiến lên Trưởng ban tác chiến.',
    deadline: 'Tuyển liên tục trong tháng',
    is_active: true,
    display_order: 2,
    created_at: new Date().toISOString(),
  },
];

// Helper to generate SEO friendly slugs
export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

// ============================================================================
// 6. QUOTE OPTIONS & PRICING PLANS MANAGEMENT (CẤU HÌNH BÁO GIÁ & GÓI DỊCH VỤ)
// ============================================================================

export const INITIAL_QUOTE_OPTIONS: QuoteOption[] = [
  // target_objective (Loại hình mục tiêu)
  {
    id: 1,
    category: 'target_objective',
    label: 'Nhà máy / Khu Công Nghiệp',
    value: 'kcn',
    price_estimate: 0,
    description: 'Kiểm soát cổng chính, hàng rào, xuất nhập kho bãi, PCCC ca đêm',
    is_active: true,
    display_order: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    category: 'target_objective',
    label: 'Tòa nhà / Cao ốc Văn phòng',
    value: 'building',
    price_estimate: 0,
    description: 'Lễ tân, thẻ từ thang máy, tuần tra bãi đỗ xe hầm, an ninh sảnh',
    is_active: true,
    display_order: 2,
    created_at: new Date().toISOString(),
  },
  {
    id: 3,
    category: 'target_objective',
    label: 'Showroom / TTTM',
    value: 'retail',
    price_estimate: 0,
    description: 'Chống thất thoát tài sản, đón tiếp khách hàng văn minh, kiểm soát quầy thu ngân',
    is_active: true,
    display_order: 3,
    created_at: new Date().toISOString(),
  },
  {
    id: 4,
    category: 'target_objective',
    label: 'Vệ sĩ VIP / Yếu nhân',
    value: 'bodyguard',
    price_estimate: 0,
    description: 'Bảo vệ áp tải, hộ tống sự kiện, tháp tùng lãnh đạo cấp cao 24/7',
    is_active: true,
    display_order: 4,
    created_at: new Date().toISOString(),
  },
  {
    id: 5,
    category: 'target_objective',
    label: 'Công trình Xây dựng / Dự án',
    value: 'construction',
    price_estimate: 0,
    description: 'Quản lý máy móc, sắt thép vật tư, kiểm soát công nhân ra vào công trường',
    is_active: true,
    display_order: 5,
    created_at: new Date().toISOString(),
  },
  {
    id: 6,
    category: 'target_objective',
    label: 'Bệnh viện / Trường học',
    value: 'education_health',
    price_estimate: 0,
    description: 'Phòng ngừa gây rối trật tự, đảm bảo an toàn tuyệt đối khuôn viên',
    is_active: true,
    display_order: 6,
    created_at: new Date().toISOString(),
  },

  // pricing_tier (Đơn giá vị trí / Ca trực)
  {
    id: 7,
    category: 'pricing_tier',
    label: 'Chốt trực 24/24 (3 ca/ngày)',
    value: 'guard_24h',
    price_estimate: 16500000,
    description: 'Ca luân phiên 8 tiếng, trực liên tục 24/7 không ngắt quãng',
    is_active: true,
    display_order: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: 8,
    category: 'pricing_tier',
    label: 'Chốt trực 12/24 (Ngày hoặc Đêm)',
    value: 'guard_12h',
    price_estimate: 9500000,
    description: 'Khung giờ hành chính 07:00 - 19:00 hoặc ca đêm 19:00 - 07:00',
    is_active: true,
    display_order: 2,
    created_at: new Date().toISOString(),
  },
  {
    id: 9,
    category: 'pricing_tier',
    label: 'Bảo vệ cơ động / Tuần tra định kỳ',
    value: 'mobile_patrol',
    price_estimate: 4500000,
    description: 'Xe mô tô cơ động tuần tra kiểm tra đột xuất 4-6 lần/ngày đêm',
    is_active: true,
    display_order: 3,
    created_at: new Date().toISOString(),
  },
  {
    id: 10,
    category: 'pricing_tier',
    label: 'Sự kiện ngắn hạn theo giờ',
    value: 'event_hourly',
    price_estimate: 180000,
    description: 'Bảo vệ hội nghị, lễ khai trương, triển lãm tính theo giờ/vị trí',
    is_active: true,
    display_order: 4,
    created_at: new Date().toISOString(),
  },

  // service_type (Gói dịch vụ & Tiện ích công nghệ kèm theo)
  {
    id: 11,
    category: 'service_type',
    label: 'Chứng chỉ PCCC & Cứu nạn cứu hộ',
    value: 'addon_pccc',
    price_estimate: 500000,
    description: 'Nhân sự có chứng chỉ nghiệp vụ PCCC do Bộ Công An cấp',
    is_active: true,
    display_order: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: 12,
    category: 'service_type',
    label: 'Hệ thống Smart Patrol GPS',
    value: 'addon_gps',
    price_estimate: 1200000,
    description: 'Điểm danh thẻ chip RFID, lộ trình tuần tra thời gian thực qua app',
    is_active: true,
    display_order: 2,
    created_at: new Date().toISOString(),
  },
  {
    id: 13,
    category: 'service_type',
    label: 'Bodycam Giám sát Ca Đêm 4K',
    value: 'addon_bodycam',
    price_estimate: 800000,
    description: 'Trang bị camera ghi hình sắc nét góc rộng có đèn hồng ngoại ban đêm',
    is_active: true,
    display_order: 3,
    created_at: new Date().toISOString(),
  },
  {
    id: 14,
    category: 'service_type',
    label: 'Chó nghiệp vụ K9 tuần tra hàng rào',
    value: 'addon_k9',
    price_estimate: 3500000,
    description: 'K9 huấn luyện đặc biệt răn đe chống đột nhập khuôn viên rộng',
    is_active: true,
    display_order: 4,
    created_at: new Date().toISOString(),
  },
];
