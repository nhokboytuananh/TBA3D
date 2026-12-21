/**
 * SubstationCAD 3D — Offline Vietnamese Help Assistant (Client-Side Only)
 * - 100% offline: zero external API calls, zero API keys, zero data sent outside browser.
 * - Strict scope: guides users on operating SubstationCAD 3D based solely on real UI/engine features.
 * - XSS-safe: all user text rendered via textContent / escaped strings; never injects raw user HTML.
 */

const ESC_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
}

/**
 * Normalize Vietnamese text for accent-insensitive, punctuation-tolerant matching.
 */
export function normalizeVi(raw) {
  let s = String(raw || '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[“”"'`~@#$%^&*()_+={}\[\]|\\:;<>?/.,!–—-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Normalize frequent domain abbreviations / spacing variants
  s = s
    .replace(/\b400\s*kva\b/g, '400kva')
    .replace(/\b>\s*400\b/g, 'tren 400')
    .replace(/\bhinh\s*2\b/g, 'hinh ii')
    .replace(/\bcot\s*2\b/g, 'cot doi')
    .replace(/\b2\s*cot\b/g, 'cot doi')
    .replace(/\b1\s*cot\b/g, 'cot don')
    .replace(/\btmdt\b/g, 'tong muc dau tu tmdt')
    .replace(/\bvttb\b/g, 'vat tu thiet bi vttb')
    .replace(/\bmba\b/g, 'may bien ap mba')
    .replace(/\bvctc\b/g, 'van chuyen thu cong vctc')
    .replace(/\bvc\s*bd\b/g, 'van chuyen duong dai vcbd')
    .replace(/\bvctmk\b/g, 'van chuyen thep ma kem vctmk')
    .replace(/\bhtxl\b/g, 'hien truong xay lap htxl')
    .replace(/\bxlsx\b/g, 'excel xlsx')
    .replace(/\bdocx\b/g, 'word docx')
    .replace(/\bautocad\b/g, 'dxf autocad')
    .replace(/\bf5\b/g, 'tai lai trang f5')
    .replace(/\b61\s*to\b/g, '61 to ban ve mau');
  return s;
}

const MASCOT_MOODS = ['wave', 'wink', 'thumbs_up', 'thinking', 'surprised', 'point'];
const THINKING_DELAY_MS = 650;

function getMascotVersionStamp() {
  return (typeof window !== 'undefined' && window.__SCAD_BUILD__?.app_version) || '2.24.0';
}

export function getMascotUrl(mood) {
  const safeMood = MASCOT_MOODS.includes(mood) ? mood : 'wave';
  return `/assets/mascot/evn-bot-${safeMood}.webp?v=${encodeURIComponent(getMascotVersionStamp())}`;
}

let _mascotPreloaded = false;
function preloadMascotAssets() {
  if (_mascotPreloaded || typeof Image === 'undefined') return;
  _mascotPreloaded = true;
  MASCOT_MOODS.forEach((m) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = getMascotUrl(m);
  });
}

/**
 * Deterministic mood classifier based on real reply outcome (never random):
 * - Out-of-scope fallback -> 'surprised'
 * - Warning / limit topics (tủ >400 kVA, thiếu đơn giá/nguồn, trạm chưa có mẫu) -> 'surprised'
 * - Normal answers (with or without quick-action buttons) -> 'thumbs_up'
 */
export function classifyReplyMood(entry) {
  if (!entry) return 'surprised';
  if (entry.replyMood === 'warning' || entry.replyMood === 'surprised') return 'surprised';
  return 'thumbs_up';
}

const TAB_LABELS = {
  view3d: 'Mô hình 3D',
  view2d: 'Bản vẽ 2D CAD',
  viewLoadProfile: 'Đồ thị phụ tải',
  viewBom: 'Bảng kê VTTB',
  viewBudget: 'Dự toán & Kinh tế',
  viewSpec: 'Thuyết minh',
};

const STATION_LABELS = {
  treo_1cot: 'Trạm treo cột đơn BTLT',
  treo_cot_doi_ngang_16m: 'Trạm treo cột đôi BTLT',
  treo_2cot_hinh2: 'Trạm treo cột hình II (Pi 2,6m)',
  treo_cot_doi_doc: 'Trạm treo cột đôi dọc BTLT',
  treo_cot_sat: 'Trạm treo trụ sắt',
  gian_2cot: 'Trạm giàn 2 cột có sàn thao tác',
  bet_kiosk: 'Trạm bệt / Kiosk hợp bộ 3 ngăn',
};

/**
 * Structured Knowledge Base — verified 100% against index.html, main.js, engine/catalog.py,
 * engine/calculator.py, engine/sample_drawings.py, engine/exporters.py, and sampleTitleBlockOverlay.js.
 */
export const HELP_KB = [
  {
    id: 'quick_start',
    group: 'a',
    title: 'Bắt đầu nhanh & Quy trình 5 bước',
    phrases: [
      'bat dau nhanh', 'huong dan su dung', 'quy trinh thiet ke', 'lam sao dung',
      'cach su dung phan mem', 'bat dau tu dau', 'cac buoc thiet ke', 'su dung app',
      'gioi thieu phan mem', 'phan mem lam duoc gi',
    ],
    keywords: ['bat dau', 'quy trinh', 'huong dan', 'tong quan', '5 buoc', 'cach dung', 'moi dung'],
    buildReply(ctx) {
      const ctxLine = ctx.stationLabel && ctx.mbaKva
        ? `Hiện bạn đang ở tab ${ctx.activeTabLabel}, cấu hình ${ctx.stationLabel} — MBA ${ctx.mbaKva} kVA (${ctx.voltageHv || 22}/0,4 kV).`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Chọn nhanh cấu hình mẫu ở ô Cấu hình trạm mẫu (Preset EVN) đầu cột trái, hoặc nhập tay ở Mục 1 (Thông tin & Khung tên) và Mục 2 (Phụ tải & MBA).',
          'Mở Mục 3 để chọn kiểu trạm (cột đơn, cột đôi, hình II, cột đôi dọc, trụ sắt, giàn, Kiosk), loại cột và cao trình thiết bị.',
          'Mở Mục 4 để kiểm tra móng tự đề xuất, biện pháp đào (Cơ giới/Thủ công), tiếp địa và thông số vận chuyển.',
          'Chuyển lần lượt các tab Mô hình 3D → Bản vẽ 2D CAD → Đồ thị phụ tải → Bảng kê VTTB → Dự toán & Kinh tế → Thuyết minh để đối chiếu kết quả.',
          'Bấm Lưu (Ctrl+S) và mở menu Xuất hồ sơ để tải đồng bộ Excel 21 sheet (gồm DM_HaoPhi_ChiTiet + 3 sheet Data gốc + SUMIFS/INDEX/MATCH), PDF A3 vector, DXF 1:1 mm, Word TM1/TM2 hoặc GLB.',
        ],
        note: 'Mọi thay đổi đều tự động tính lại ngay và lưu nháp vào trình duyệt.',
        actions: [
          { label: 'Chọn Preset EVN', selector: '#presetPickerBtn', mobileFallback: { tab: 'view3d', selector: '#camPresetSelect' } },
          { label: 'Mở tab Dự toán', tab: 'viewBudget', selector: '#viewBudget .view-page-title' },
          { label: 'Mở menu Xuất hồ sơ', openExportMenu: true, selector: '#btnExportMenu' },
        ],
        followUps: [
          'Nhập cự ly vận chuyển ở đâu?',
          'Móng tự đề xuất theo cột thế nào?',
          'Xuất Excel sửa được ở đâu?',
        ],
      };
    },
  },

  {
    id: 'station_mba_params',
    group: 'b',
    title: 'Nhập thông số Trạm, Phụ tải, MBA & Tủ hạ áp',
    phrases: [
      'nhap thong so', 'nhap phu tai', 'chon cong suat mba', 'chon may bien ap',
      'he so ksd', 'he so kdt', 'cos phi', 'cap dien ap', '22kv', '35kv',
      'mba 2 cap', 'loi amorphous', 'ton silic', 'kich thuoc tu ha ap', 'so lo xuat tuyen',
      'them phu tai', 'do thi phu tai 24h', 'tu dong chon mba',
    ],
    keywords: ['phu tai', 'may bien ap', 'mba', 'ksd', 'kdt', 'cosphi', 'dien ap', 'amorphous', 'tu ha ap', 'ap to mat', 'aptomat'],
    buildReply(ctx) {
      const ctxLine = ctx.mbaKva
        ? `Hiện bạn đang chọn MBA ${ctx.mbaKva} kVA (${ctx.voltageHv || 22}/0,4 kV), kiểu trạm ${ctx.stationLabel || 'đang chọn'}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Mở Mục 1 (Thông tin Công trình & Khung tên) để nhập tên trạm (hiện trên biển tên 3D), tên công trình, xuất tuyến, số cột, địa điểm.',
          'Mở Mục 2 (Phụ tải & Thông số MBA): bấm + Thêm phụ tải để nhập công suất từng thiết bị, chỉnh Ksd, Kđt, Cosφ và hệ số quá tải k_qt.',
          'Bật Tự động chọn gam công suất MBA chuẩn EVN hoặc tắt để tự chọn Công suất MBA (kVA), cấp điện áp 22/35 kV, MBA 2 cấp và loại lõi (Amorphous / Tôn silic CRGO).',
          'Muốn chỉnh kích thước vỏ tủ hạ áp (Rộng/Cao/Sâu, 0 = Tự động), cỡ áptômát nhánh hoặc số lộ xuất tuyến, mở Mục 3 (Kiểu trạm, Cột, Xà & Cao trình 3D).',
        ],
        note: 'Bạn có thể bấm Phân bố giờ 24h ở Mục 2 hoặc mở tab Đồ thị phụ tải để chỉnh lịch vận hành SX Chính / SX Thử.',
        actions: [
          { label: 'Tới Mục 2 (MBA & Phụ tải)', section: 'sec_2', selector: '#inp_mba_kva', focus: true, mobileFallback: { tab: 'viewLoadProfile', selector: '#loadProfileContainer' } },
          { label: 'Mở tab Đồ thị phụ tải', tab: 'viewLoadProfile', selector: '#loadProfileContainer' },
        ],
        followUps: [
          'Tủ >400 kVA vì sao có cảnh báo?',
          'Chọn cấu hình cột đôi / hình II ở đâu?',
          'Móng tự đề xuất theo chiều cao cột thế nào?',
        ],
      };
    },
  },

  {
    id: 'station_steel_pole',
    group: 'c',
    title: 'Chọn Trạm treo Trụ sắt / Cột thép hình',
    phrases: [
      'chon tru sat', 'chon cot thep', 'cot sat hinh', 'tram treo tru sat',
      'tru sat o dau', 'cot thep o dau', 'cs 10', 'cs 12', 'cs 14', 'cs 16',
      'mong cot sat', 'tba 127',
    ],
    keywords: ['tru sat', 'cot sat', 'cot thep', 'bu long neo', 'cs10', 'cs12', 'cs14', 'cs16'],
    buildReply(ctx) {
      const ctxLine = ctx.stationLabel
        ? `Hiện bạn đang chọn kiểu trạm: ${ctx.stationLabel}${ctx.poleDisplay ? `, cột ${ctx.poleDisplay}` : ''}${ctx.foundationCode ? `, móng ${ctx.foundationCode}` : ''}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Mở Mục 3 (Kiểu trạm, Cột, Xà & Cao trình 3D) ở cột thông số bên trái.',
          'Tại ô Kiểu kết cấu Trạm biến áp, chọn “Trạm treo trụ sắt (TBA-127, 130–133)”.',
          'Tại ô Loại cột BTLT / Trụ sắt ngay bên dưới, chọn cỡ trụ sắt mạ kẽm: CS-10 (10m — TBA-127), CS-12 (12m), CS-14 (14m) hoặc CS-16 (16m).',
          'Hệ thống sẽ tự chuyển móng đề xuất ở Mục 4 sang M-CS (Móng cột sắt bu lông neo) và tự chọn bộ tờ mẫu TBA-127, TBA-130..133 trong tab Bản vẽ 2D CAD.',
        ],
        note: 'Nếu cần chiều cao khác chuẩn, nhập vào ô Cao cột riêng (m, 0=Chuẩn) kế bên ô loại cột.',
        actions: [
          { label: 'Tới ô Kiểu trạm (Mục 3)', section: 'sec_3', selector: '#inp_station_type', focus: true, mobileFallback: { tab: 'view3d', selector: '#hudTitle' } },
          { label: 'Tới ô Loại cột / Trụ sắt', section: 'sec_3', selector: '#inp_pole_type', focus: true, mobileFallback: { tab: 'view2d', selector: '#cadSheetStrip' } },
        ],
        followUps: [
          'Chọn cấu hình cột đôi / hình II ở đâu?',
          'Móng tự đề xuất và đổi móng tay thế nào?',
          'Xem bộ bản vẽ mẫu 61 tờ ở đâu?',
        ],
      };
    },
  },

  {
    id: 'station_double_pole',
    group: 'c',
    title: 'Chọn cấu hình Cột đơn / Cột đôi / Hình II / Giàn / Kiosk',
    phrases: [
      'chon cau hinh cot doi', 'cot doi', 'hinh ii', 'cot hinh ii', 'tram hinh ii',
      'cot doi doc', 'cot doi ngang', 'cot don', 'tram gian', 'tram kiosk', 'tram bet',
      'kieu tram', 'kieu ket cau tram', 'doi kieu tram', 'pi 2 6m',
    ],
    keywords: ['cot doi', 'hinh ii', 'cot don', 'kieu tram', 'kieu ket cau', 'tram gian', 'kiosk', 'tram bet', 'doi doc'],
    buildReply(ctx) {
      const ctxLine = ctx.stationLabel
        ? `Hiện bạn đang chọn: ${ctx.stationLabel}${ctx.poleDisplay ? ` · cột ${ctx.poleDisplay}` : ''}${ctx.foundationCode ? ` · móng ${ctx.foundationCode}` : ''}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Mở Mục 3 (Kiểu trạm, Cột, Xà & Cao trình 3D) ở cột trái.',
          'Tại ô Kiểu kết cấu Trạm biến áp, chọn đúng cấu hình cần thiết kế:',
          'Nhóm có đủ tờ mẫu 2026 (TBA-101..138): Trạm treo cột đơn BTLT; Trạm treo cột đôi BTLT (ngang 12/14/16m); Trạm treo cột hình II (Pi 2,6m); Trạm treo cột đôi dọc BTLT (TBA-126, 134–138); Trạm treo trụ sắt (TBA-127, 130–133).',
          'Nhóm mở rộng (chưa có tờ mẫu kết cấu 2026): Trạm giàn 2 cột có sàn thao tác (320–1000 kVA) và Trạm bệt / Kiosk hợp bộ 3 ngăn (400–1600 kVA).',
          'Chọn chiều cao cột ở ô Loại cột BTLT / Trụ sắt (8,5m → 20m) — móng ở Mục 4, 3D và danh mục bản vẽ 2D sẽ tự cập nhật theo.',
        ],
        note: 'Bạn cũng có thể đổi nhanh qua ô Cấu hình trạm mẫu (Preset EVN) ở đầu cột trái (có sẵn mẫu Cột đơn 100kVA và Cột đôi 320kVA).',
        actions: [
          { label: 'Mở ô Kiểu kết cấu trạm', section: 'sec_3', selector: '#inp_station_type', focus: true, mobileFallback: { tab: 'view3d', selector: '#hudTitle' } },
          { label: 'Mở Preset EVN', selector: '#presetPickerBtn', mobileFallback: { tab: 'view3d', selector: '#camPresetSelect' } },
        ],
        followUps: [
          'Chọn trụ sắt / cột thép ở đâu?',
          'Móng tự đề xuất theo chiều cao cột thế nào?',
          'Vì sao trạm giàn / Kiosk có cảnh báo bản vẽ?',
        ],
      };
    },
  },

  {
    id: 'foundation_auto_manual',
    group: 'd',
    title: 'Móng tự đề xuất theo cột & Đổi chủng loại móng thủ công',
    phrases: [
      'mong tu de xuat', 'de xuat mong', 'chon mong', 'doi mong', 'doi chung loai mong',
      'mong thu cong', 'doi mong tay', 'theo de xuat', 'khoi phuc mong', 'mong cot',
      'chieu cao cot chon mong', 'mt 0', 'mt 1', 'mt 2', 'mt 3', 'mt 4', 'mt 5',
      'mtd 1', 'mtd 2', 'mtdb 2a', 'mtdb 3a', 'be tong mong', 'bt chen',
    ],
    keywords: ['mong', 'chung loai mong', 'de xuat mong', 'bt lot', 'bt chen', 'van khuon', 'dzta 36', 'dzta 46'],
    buildReply(ctx) {
      const modeTxt = ctx.foundationAuto === true
        ? 'đang bật Tự đề xuất'
        : (ctx.foundationAuto === false ? `đang chọn tay (đề xuất gốc: ${ctx.foundationRec || '—'})` : '');
      const ctxLine = ctx.foundationCode
        ? `Hiện bạn đang chọn cột ${ctx.poleDisplay || '—'}, móng ${ctx.foundationCode}${modeTxt ? ` (${modeTxt})` : ''}, biện pháp ${ctx.foundationMethodLabel || 'Cơ giới'}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Mở Mục 4 (Móng, Tiếp địa & Vận chuyển) ở cột thông số bên trái.',
          'Khi ô “Tự đề xuất móng theo cao & kiểu cột” đang tích: app tự chọn móng theo chiều cao & kiểu cột (cột đơn BTLT: MT-0 đến MT-5; cột đôi: MTĐB-2a / MTĐB-3a; trụ sắt: M-CS; Kiosk: BT-KIOSK).',
          'Để đổi móng thủ công: chọn trực tiếp tại ô Chủng loại móng cột (MT-0..MT-5, MTĐ-1/2/3A, MTĐB-2a/3a, M-CS, BT-KIOSK). App sẽ tự bỏ tích tự động và hiện cảnh báo đối chiếu ở bảng DRC.',
          'Muốn quay lại đúng móng mặc định theo cột, bấm nút “Theo đề xuất” ngay cạnh dòng Tự đề xuất móng.',
        ],
        note: 'Khi đổi móng, toàn bộ khối lượng đào/đắp/đất thừa, BT lót M100, BT móng M150, BT chèn M200, cốt thép, ván khuôn, mô hình 3D, bảng kê, dự toán và tờ mẫu ĐZTA (DZTA-36/36A/46C/46D) tự đồng bộ ngay.',
        actions: [
          { label: 'Tới ô Chủng loại móng (Mục 4)', section: 'sec_4', selector: '#inp_foundation_type', focus: true, mobileFallback: { tab: 'viewBom', selector: '#bomContainer' } },
          { label: 'Xem tóm tắt khối lượng móng', section: 'sec_4', selector: '#fndSummaryBox', mobileFallback: { tab: 'viewBudget', selector: '#budgetContainer' } },
        ],
        followUps: [
          'Đào móng thủ công khác cơ giới chỗ nào?',
          'Xem 11 tờ móng ĐZTA bổ sung 9/2026 ở đâu?',
          'Vì sao một số móng hiện cảnh báo ván khuôn = 0?',
        ],
      };
    },
  },

  {
    id: 'foundation_method_tc',
    group: 'd',
    title: 'Đào móng Thủ công (TC) vs Cơ giới (CG)',
    phrases: [
      'dao mong thu cong', 'dao thu cong', 'dao co gioi', 'co gioi thu cong',
      'bien phap dao mong', 'bien phap thi cong mong', 'khac co gioi cho nao',
      'may dao', 'ab 25102', 'tc dao', 'bien the tc', 'dao dat thu cong',
    ],
    keywords: ['dao mong', 'co gioi', 'bien phap dao', 'may dao', 'ab25102', 'bien the tc', 'dat cap ii'],
    buildReply(ctx) {
      const ctxLine = ctx.foundationCode
        ? `Hiện bạn đang chọn móng ${ctx.foundationCode} với biện pháp đào: ${ctx.foundationMethodLabel || 'Cơ giới — Máy đào (AB.25102)'}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Mở Mục 4 (Móng, Tiếp địa & Vận chuyển) → ô Biện pháp đào móng ngay cạnh ô Chủng loại móng.',
          'Chọn “Cơ giới — Máy đào (AB.25102)” để tính đào đất hố móng bằng máy đào theo định mức TT38.',
          'Chọn “Thủ công — Biến thể TC (đất II/III)” khi địa hình không đưa được máy đào vào hiện trường.',
          'Điểm khác biệt: biến thể TC giữ nguyên kích thước & khối lượng đào/đắp/BT của móng, chỉ gắn hậu tố -TC và chuyển công tác đào đất sang mã đào thủ công TC-DAO-II/III.',
        ],
        note: 'Lưu ý minh bạch nguồn: hao phí NC/MTC cho mã đào thủ công TC-DAO-II/III chưa có hệ số gốc trong bản chắt lọc nên app đang để 0 và ghi chú rõ “chờ bổ sung” — bạn có thể điền trực tiếp ở sheet DM_HaoPhi_ChiTiet trong file Excel 21 sheet.',
        actions: [
          { label: 'Tới ô Biện pháp đào móng', section: 'sec_4', selector: '#inp_foundation_method', focus: true, mobileFallback: { tab: 'viewBudget', selector: '#budgetContainer' } },
          { label: 'Mở tab Dự toán xem bảng NC/MTC', tab: 'viewBudget', selector: '#budgetContainer' },
        ],
        followUps: [
          'Móng tự đề xuất theo chiều cao cột thế nào?',
          'Các đơn giá còn thiếu nhập ở ô nào?',
          'Xuất Excel sửa được thế nào?',
        ],
      };
    },
  },

  {
    id: 'location_wage_labor',
    group: 'h',
    title: 'Chọn địa điểm xây dựng & Bảng giá nhân công theo NHÓM Quảng Ngãi (CV 4895/SXD-KTVL)',
    phrases: [
      'bang luong', 'dia diem xay dung', 'chon dia diem', 'chon tinh', 'chon xa phuong',
      'vung luong', 'vung 3', 'vung 4', 'vung iii', 'vung iv', 'luong toi thieu',
      'don gia nhan cong', 'gia nhan cong', 'nhan cong tu thay doi', 'bang luong co tu thay doi',
      '4895', '4895 sxd', 'cv 4895', 'cot 4', 'cot 5', 'cot 6', 'cot 7', '4 cot',
      'tay tra', 'tay tra bong', 'thanh bong', 'ly son', 'nghia lo', 'kon plong',
      'quang ngai 2026', 'quang ngai 2027', 'luong 2027', 'nd 399', 'nd 293', 'khoi phuc mac dinh dia phuong',
      'tt37 2026', 'tt36 2026', 'tt38 2026', 'nd 206',
    ],
    keywords: ['bang luong', 'dia diem', 'vung luong', 'luong toi thieu', 'nhan cong', 'quang ngai', '4895', 'tay tra', 'ly son', '399', '293', 'tt37'],
    buildReply(ctx) {
      const locStr = [ctx.wageProvince || 'Quảng Ngãi', ctx.wageWard].filter(Boolean).join(' · ');
      const colStr = ctx.wageCol ? ` · Cột ${ctx.wageCol}` : '';
      const coeffStr = ctx.wageCoeff && Number(ctx.wageCoeff) !== 1 ? ` (hệ số ×${String(ctx.wageCoeff).replace('.', ',')})` : '';
      const ctxLine = `Hiện tại: ${locStr} · Vùng ${ctx.wageRegion || 'III'}${colStr}${coeffStr} · Năm ${ctx.wageYear || 2026}${ctx.wageMinMonthly ? ` (LTT vùng tham chiếu: ${ctx.wageMinMonthly}/tháng)` : ''}.`;
      return {
        contextLine: ctxLine,
        steps: [
          'Từ 01/07/2026: NĐ 206/2026 thay NĐ 10/2021; TT36/2026 thay TT11/2021; TT37/2026 thay TT13/2021 + TT01/2025 (đơn giá nhân công tính theo NHÓM, bỏ bậc thợ; giá ca máy Phụ lục IV TT37/2026 + nhiên liệu Petrolimex); TT38/2026 thay TT12/2021. Thông tư 36/2022/TT-BCT chỉ ban hành định mức hao phí chuyên ngành điện.',
          'Mở tab Dự toán & Kinh tế → mục “ĐỊA ĐIỂM XÂY DỰNG & ĐƠN GIÁ NHÂN CÔNG (CV 4895/SXD-KTVL 01/07/2026 · TT37/2026)” để chọn Tỉnh/TP, Xã/Phường/Đặc khu và Năm áp dụng (2026 / 2027). Ô Vùng / Cột giá tự nhận và ĐÃ KHÓA (không cho đổi tay).',
          'Quảng Ngãi nạp đủ 14 nhóm nhân công × 96 địa bàn theo Công văn 4895/SXD-KTVL ngày 01/07/2026 (4 cột): [4] Quảng Ngãi III (14 xã/phường), [5] Kon Tum III (11), [6] Quảng Ngãi IV (42), [7] Kon Tum IV (29).',
          'Hệ số tự động cột [6]: Tây Trà, Tây Trà Bồng, Thanh Bồng × 1,10 (Nhóm 1: 251.130); Đặc khu Lý Sơn × 1,17 (Nhóm 1: 267.111) cho Nhóm I + vận hành máy/tàu + thợ lặn. Cập nhật 01 lần/năm bằng nút “Tải mẫu bảng lương (.xlsx)” & “Nạp bảng lương Excel (.xlsx)” (kiểm tra lỗi từng ô; chọn năm vượt bảng đã nạp sẽ cảnh báo và chặn xuất ở Mục 1).',
        ],
        note: 'Phân biệt rõ: Lương tối thiểu vùng (2026: Vùng III 4.140.000 / Vùng IV 3.700.000; từ 01/01/2027: 4.450.000 / 4.040.000) CHỈ là tham chiếu, không tự tăng giá nhân công năm 2027.',
        actions: [
          { label: 'Mở mục Địa điểm & Bảng lương', tab: 'viewBudget', selector: '#budgetLocationWageSec' },
          { label: 'Chọn Xã / Phường / Đặc khu', tab: 'viewBudget', selector: '#selWageWard', focus: true },
          { label: 'Sửa ô vàng đơn giá NC', tab: 'viewBudget', selector: '#wageLaborTable .wage-rate-inp', focus: true },
        ],
        followUps: [
          'Quyết định 4970/QĐ-BCT đã được thay bằng Thông tư 36/2022/TT-BCT thế nào?',
          'Xuất Excel sửa được thế nào?',
          'Các đơn giá còn thiếu nhập ở ô nào?',
        ],
      };
    },
  },

  {
    id: 'legacy_4970_to_tt36',
    group: 'e',
    title: 'Thay thế Quyết định 4970/QĐ-BCT bằng Thông tư 36/2022/TT-BCT',
    phrases: [
      '4970', '4970 bct', '4970 qd bct', 'quyet dinh 4970', 'bac hang',
      'bac hang 4970', 'bac hang van chuyen', 'don gia bac hang', 'thay the 4970',
      'thong tu 36 2022', 'tt36 2022', 'tt 36 2022', '36 2022 tt bct',
    ],
    keywords: ['4970', 'bac hang', 'tt36', '36 2022'],
    buildReply(ctx) {
      const ctxLine = ctx.haulKm !== undefined
        ? `Hiện tại mục Vận chuyển đang đặt cự ly đường dài ${ctx.haulKm} km${ctx.vcCode ? ` (mã ${ctx.vcCode})` : ''}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Quyết định 4970/QĐ-BCT đã hết hiệu lực; nay áp dụng Thông tư 36/2022/TT-BCT ngày 22/12/2022 của Bộ Công Thương (ban hành bộ định mức dự toán chuyên ngành lắp đặt đường dây tải điện và lắp đặt trạm biến áp, có hiệu lực từ 10/02/2023).',
          'Trong app, mục “2. Giá cấu kiện thép mạ kẽm đến chân hiện trường (sheet VCtmk — định mức vận chuyển, bốc dỡ theo Thông tư 36/2022/TT-BCT)” nằm tại tab Dự toán & Kinh tế → VẬN CHUYỂN VTTB.',
          'Ô “Đơn giá vận chuyển (đ/T·km)” (mặc định 2.650) và “Phí bốc dỡ VCtmk (đ/tấn)” (mặc định 145.000, định mức bốc dỡ cấu kiện thép D1.3021/22 theo TT36/2022/TT-BCT) cho phép nhập/chỉnh trực tiếp theo đơn giá địa phương và thực tế.',
        ],
        note: 'Lưu ý: Thông tư 36/2022/TT-BCT ban hành định mức hao phí (không ấn định mức giá tiền); đơn giá tiền (đ/T·km, đ/tấn) do người lập dự toán chỉnh theo bảng giá địa phương/thực tế trên app hoặc trên ô vàng sheet Van_Chuyen của Excel.',
        actions: [
          { label: 'Mở ô Đơn giá vận chuyển VCtmk', tab: 'viewBudget', selector: '.vc-cfg-card input[data-vckey="vctmk_rate_km"]', focus: true },
          { label: 'Xem Mục 2 Giá thép mạ kẽm (VCtmk)', tab: 'viewBudget', selector: '#vcSecVctmk' },
        ],
        followUps: [
          'Nhập cự ly vận chuyển ở đâu?',
          'Các đơn giá vận chuyển còn thiếu nhập ở đâu?',
          'Xuất Excel sửa được thế nào?',
        ],
      };
    },
  },

  {
    id: 'transport_config',
    group: 'e',
    title: 'Nhập thông số Vận chuyển (VC-BD · VCtmk · VCTC · Đất thừa · Hotline)',
    phrases: [
      'nhap cu ly van chuyen', 'cu ly van chuyen', 'van chuyen o dau', 'cach tinh van chuyen',
      'van chuyen thu cong', 'he so loai duong', 'he so non tai', 'non tai', 'loai duong',
      'ma hieu van chuyen', 'moc cu ly', 'vc bd', 'vctmk', 'vctc', 'dat thua', 'vc hotline',
      'van chuyen be tong', 'boc do', 'don gia van chuyen', 'hien truong xay lap', 'am 33016', 'am 33013',
      'ab 41433', 'ab 42133', 'van chuyen vat tu', 'd1 3021', 'd1 3031', 'd1 3041', 'd1 3051', 'd1 3061',
    ],
    keywords: ['van chuyen', 'cu ly', 'vctc', 'vctmk', 'vcbd', 'non tai', 'loai duong', 'boc do', 'dat thua', 'hotline', 'cuoc vc'],
    buildReply(ctx) {
      const ctxLine = ctx.haulKm !== undefined
        ? `Hiện tại: cự ly đường dài ${ctx.haulKm} km${ctx.vcCode ? ` (mã ${ctx.vcCode})` : ''}, VCTC ${ctx.vctcM ?? 0} m, HS loại đường ${ctx.vcRoadCoeff ?? 1}, HS non tải ${ctx.vcUnderloadCoeff ?? 1}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Chỉnh nhanh ở Mục 4 (khối Vận chuyển): nhập Cự ly đường dài (km, mặc định 60 km), Cự ly thủ công VCTC (m), HS loại đường và HS non tải.',
          'Để chỉnh đầy đủ mọi thông số, bấm nút “Chi tiết →” ở Mục 4 hoặc mở tab Dự toán & Kinh tế rồi cuộn tới mục VẬN CHUYỂN VTTB.',
          'Tại đây chỉnh được đầy đủ 6 nhóm thật đang có: (1) Đường dài cơ giới VC-BD (mã ô tô AM.33011–16, AM.23111–16, AM.23211–16 đối chiếu TT36/2022/TT-BCT chuyên ngành + TT38/2026/TT-BXD & bảng cước địa phương; bốc dỡ chuyên ngành D1.3021–D1.3062 theo Thông tư 36/2022/TT-BCT); (2) Thép mạ kẽm đến HTXL (sheet VCtmk — định mức vận chuyển, bốc dỡ theo Thông tư 36/2022/TT-BCT; đơn giá vận chuyển mặc định 2.650 đ/T·km và bốc dỡ 145.000 đ/tấn chỉnh theo địa phương); (3) Bê tông 3 mác (M100/M150/M200); (4) Đất thừa = đào − đắp (AB.41433 ≤1000m & AB.42133 tiếp ≤5km theo TT38/2026/TT-BXD); (5) Vận chuyển thủ công VCTC (nhóm D1.1000 TT36/2022/TT-BCT, 4 mốc ≤100/≤300/≤500/>500 m, 12 nhóm vật tư); (6) VC Hotline (ĐM dầu 0,22 & 0,155 l/km).',
          'Mọi chỉnh sửa tự tính lại ngay cước vận chuyển, Tổng mức đầu tư, tự lưu nháp và xuất sang ô vàng nhạt có công thức sống trên sheet Van_Chuyen của file Excel.',
        ],
        note: 'Định mức vận chuyển, bốc dỡ chuyên ngành điện áp dụng theo Thông tư 36/2022/TT-BCT (hiệu lực 10/02/2023), còn các đơn giá tiền nhập/chỉnh theo địa phương/thực tế.',
        actions: [
          {
            label: 'Mở ô Cự ly (Mục 4)',
            section: 'sec_4',
            selector: '#inp_haul_distance_km',
            focus: true,
            mobileFallback: { tab: 'viewBudget', selector: '.vc-cfg-card input[data-vckey="haul_distance_km"]' },
          },
          {
            label: 'Bảng Vận chuyển đầy đủ (Dự toán)',
            tab: 'viewBudget',
            selector: '.vc-cfg-card input[data-vckey="haul_distance_km"]',
            focus: true,
          },
        ],
        followUps: [
          'Các đơn giá vận chuyển còn thiếu nhập ở đâu?',
          'Xuất Excel sheet Van_Chuyen sửa công thức thế nào?',
          'Lưu nháp sau khi chỉnh cự ly thế nào?',
        ],
      };
    },
  },

  {
    id: 'grounding_setup',
    group: 'f',
    title: 'Thiết lập Hệ thống Tiếp địa & Điện trở suất đất',
    phrases: [
      'tiep dia', 'he thong tiep dia', 'dien tro tiep dia', 'dien tro suat dat',
      'tiep dia gieng', 'tdg 1c', 'tdg 3c', 'tdg 6c', 'tdg 9c', 'td 24', 'td 32',
      'td 38', 'td 48', 'td 60', 'tba 120', 'tba 122a', 'coc tiep dia', 'r td',
    ],
    keywords: ['tiep dia', 'dien tro suat', 'coc l63', 'gieng tiep dia', 'tdg', 'rtd', 'rho'],
    buildReply(ctx) {
      const ctxLine = ctx.groundingLabel
        ? `Hiện bạn đang chọn tiếp địa: ${ctx.groundingLabel}${ctx.rTd ? ` · Kết quả R_tđ = ${ctx.rTd}` : ''}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Mở Mục 4 (Móng, Tiếp địa & Vận chuyển) → ô Hệ thống tiếp địa.',
          'Chọn nhóm mẫu chuẩn 2026: Tiếp địa giếng TĐG-1C / 3C / 6C / 9C (ứng với tờ TBA-120A..122), Tiếp địa trạm cọc L63 TĐ-24 / 32 / 38 / 48 / 60 (tờ TBA-122A), hoặc Dùng chung.',
          'Nhập Điện trở suất đất ρ (Ω·m) ở ô ngay dưới để app tính điện trở tiếp địa R_tđ và kiểm tra đạt/không đạt chuẩn EVN ở bảng Kết quả bên phải.',
        ],
        note: 'Các mã cũ (RL-4C, LR-6..12, RL-40) nằm ngoài bộ mẫu 2026 nên app tự hiển thị tờ phụ lục PL-05 và cảnh báo thay vì gán nhầm số hiệu TBA.',
        actions: [
          { label: 'Tới ô Hệ thống tiếp địa (Mục 4)', section: 'sec_4', selector: '#inp_grounding_type', focus: true, mobileFallback: { tab: 'viewBom', selector: '#bomContainer' } },
          { label: 'Tới ô Điện trở suất ρ', section: 'sec_4', selector: '#inp_soil_resistivity', focus: true, mobileFallback: { tab: 'viewBudget', selector: '#budgetContainer' } },
        ],
        followUps: [
          'Xem bản vẽ tiếp địa TBA-120..122A ở đâu?',
          'Móng tự đề xuất theo chiều cao cột thế nào?',
          'Kiểm tra bảng kê thép tiếp địa ở đâu?',
        ],
      };
    },
  },

  {
    id: 'bom_vttb',
    group: 'g',
    title: 'Bảng kê VTTB — Chỉnh khối lượng, đơn giá & Tồn kho',
    phrases: [
      'bang ke vttb', 'bang ke vat tu', 'vat tu thiet bi', 'ton kho', 'tan dung ton kho',
      'sua don gia vat tu', 'sua khoi luong vat tu', 'mua moi hay ton kho', 'bang ke dien xay dung',
    ],
    keywords: ['bang ke', 'vttb', 'vat tu', 'ton kho', 'mua moi', 'thiet bi', 'vl xd'],
    buildReply(ctx) {
      const ctxLine = ctx.tmdtText
        ? `Hiện Tổng mức đầu tư (VAT) đang hiển thị: ${ctx.tmdtText}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Mở tab Bảng kê VTTB trên thanh điều hướng trên cùng.',
          'Bảng kê tách rõ Bảng I — Điện (gắn nhãn TB vào chi phí Thiết bị hoặc VL→XD vào chi phí Xây dựng) và Bảng II — Xây dựng (cột, xà, móng, tiếp địa).',
          'Bạn có thể sửa trực tiếp ô Khối lượng hoặc Đơn giá mua mới (VNĐ) ngay trên từng dòng bảng kê; dự toán và TMĐT sẽ tự tính lại.',
          'Để chuyển từng vật tư sang Tận dụng tồn kho (đơn giá mua = 0 đ), tích ô Tồn kho ở cột cuối dòng, hoặc bật công tắc tổng “Tận dụng VTTB tồn kho EVN” ở Mục 4.',
        ],
        note: 'Mọi chỉnh sửa trên Bảng kê VTTB được đồng bộ sang Bảng đối chiếu trong tab Dự toán & Kinh tế và file Excel 21 sheet.',
        actions: [
          { label: 'Mở tab Bảng kê VTTB', tab: 'viewBom', selector: '#bomContainer' },
          { label: 'Bật/tắt Tồn kho tổng (Mục 4)', section: 'sec_4', selector: '#inp_use_inventory_stock', mobileFallback: { tab: 'viewBom', selector: '#bomContainer' } },
        ],
        followUps: [
          'Xem tổng mức đầu tư & nhân công ở đâu?',
          'Nhập cự ly vận chuyển ở đâu?',
          'Xuất Excel 21 sheet thế nào?',
        ],
      };
    },
  },

  {
    id: 'budget_norms',
    group: 'h',
    title: 'Dự toán, TMĐT, Nhân công & Cập nhật Định mức',
    phrases: [
      'du toan', 'tong muc dau tu', 'tmdt', 'nhan cong', 'dinh muc', 'tt38', 'tt12',
      'may thi cong', 'chi phi khac', 'tu van dtxd', 'khao sat', 'kiem toan', 'bao hiem',
      'nhap dinh muc', 'cap nhat dinh muc', 'npv', 'irr', 'phan tich kinh te',
    ],
    keywords: ['du toan', 'tong muc dau tu', 'nhan cong', 'dinh muc', 'tt38', 'mtc', 'qlda', 'ptkttc', 'chi phi'],
    buildReply(ctx) {
      const ctxLine = ctx.tmdtText
        ? `Tổng mức đầu tư (sau VAT) hiện tại: ${ctx.tmdtText}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Mở tab Dự toán & Kinh tế để xem Bảng tổng hợp dự toán ĐTXD (theo TT38/2026, NĐ 214/2025, NĐ 193/2026, VB 9225).',
          'Mở khung “Định mức TT38/2026 · Phiên bản & Cập nhật Excel mẫu” ở đầu tab để xem bộ hiện hành TT38/2026 (đã thay thế định mức XD cũ từ 01/07/2026), hoặc bấm Xuất/Nhập định mức (.xlsx) theo đúng mẫu chuẩn.',
          'Kéo xuống để chỉnh các tùy chọn hệ số (CĐT tự QLDA ×0,8, ĐBKK ×1,35, Không thuê TV thẩm tra ×0,8, HSMT, Kiểm toán, Bảo hiểm CV 1000, nhập tay chi phí khảo sát).',
          'Xem tiếp bên dưới: Bảng đối chiếu VTTB → XD/TB, Bảng Nhân công & Máy thi công chi tiết, Mục Vận chuyển VTTB và Phân tích Kinh tế Tài chính (PTKTTC).',
        ],
        note: 'Các định mức mới tách riêng (BT chèn AF.11213, ván khuôn AF.81122, đào thủ công TC) giữ hao phí = 0 để không bịa số; bạn có thể điền trực tiếp trong Excel xuất ra.',
        actions: [
          { label: 'Mở tab Dự toán & Kinh tế', tab: 'viewBudget', selector: '#budgetContainer' },
          { label: 'Mở khung Phiên bản định mức', tab: 'viewBudget', selector: '.budget-collapsible summary' },
          { label: 'Xuất Dự toán Excel (21 sheet)', openExportMenu: true, selector: '#btnExportExcel' },
        ],
        followUps: [
          'Nhập cự ly vận chuyển ở đâu?',
          'Xuất Excel sửa được thế nào?',
          'Các đơn giá còn thiếu nhập ở ô nào?',
        ],
      };
    },
  },

  {
    id: 'drawings_61_sheets',
    group: 'i',
    title: 'Xem bộ 61 tờ Bản vẽ mẫu Vector & Xuất PDF / DXF / SVG',
    phrases: [
      'ban ve mau', '61 to', '50 to', '11 to dzta', 'to ban ve', 'xem ban ve',
      'ban ve 2d', 'xuat pdf', 'xuat dxf', 'xuat svg', 'ban ve a3', 'in den trang',
      'toan man hinh ban ve', 'bo sung 9 2026', 'dzta',
    ],
    keywords: ['ban ve', '61 to', 'dzta', 'pdf', 'dxf', 'svg', 'a3', 'vector', '2d cad'],
    buildReply(ctx) {
      const ctxLine = ctx.sheetCount
        ? `Cấu hình hiện tại đang nạp ${ctx.sheetCount} tờ trong tab Bản vẽ 2D CAD${ctx.activeSheetLabel ? ` (đang chọn: ${ctx.activeSheetLabel})` : ''}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Mở tab Bản vẽ 2D CAD trên thanh trên cùng. Hệ thống tích hợp 61 tờ vector mẫu (50 tờ TBA-101..TBA-139D + 11 tờ ĐZTA bổ sung 9/2026) và tự lọc đúng các tờ khớp cấu hình trạm/cột/móng/tiếp địa.',
          'Bấm tên tờ trên dải thanh phía trên (hoặc nút mũi tên < / >) để chuyển tờ; dùng Nền giấy A3 / In Đ&T / Nền tối CAD, Vừa khung / 100% / Toàn MH để soi chi tiết.',
          'Muốn hiển thị đủ cả 11 tờ ĐZTA bổ sung 9/2026 (DZTA-36, 36A, 46C, 46D, 275, 183, 276–280), tích ô “Hiển thị đủ 11 tờ ĐZTA bổ sung 9/2026” ở Mục 4.',
          'Xuất file ngay trên thanh công cụ tab 2D: nút PDF A3 (vector chuẩn mẫu + lớp phủ khung tên, có ô In Đ&T), nút .DXF (tỉ lệ 1:1 mm sinh tham số) hoặc nút SVG (tờ đang xem).',
        ],
        note: 'PDF A3 giữ nguyên nét vector trích trực tiếp từ hồ sơ mẫu 2026; còn .DXF là bản vẽ sinh tham số tỉ lệ 1:1 mm để chỉnh sửa trong AutoCAD.',
        actions: [
          { label: 'Mở tab Bản vẽ 2D CAD', tab: 'view2d', selector: '#cadSheetStrip' },
          { label: 'Tới nút xuất PDF A3 / DXF', tab: 'view2d', selector: '#btnExportPdfDrawings2' },
          { label: 'Bật đủ 11 tờ ĐZTA (Mục 4)', section: 'sec_4', selector: '#inp_include_dzta_supplements', mobileFallback: { tab: 'view2d', selector: '#cadSheetStrip' } },
        ],
        followUps: [
          'Khung tên bản vẽ không nhảy tên thì sửa ở đâu?',
          'Vì sao tủ >400 kVA không có tờ mẫu TBA-139?',
          'Xuất Excel & Word thuyết minh ở đâu?',
        ],
      };
    },
  },

  {
    id: 'titleblock_overlay',
    group: 'i',
    title: 'Khung tên bản vẽ tự nhảy & Cách sửa khi không nhảy tên',
    phrases: [
      'khung ten', 'khong nhay ten', 'sua khung ten', 'nguoi ky', 'ten nguoi ky',
      'p giam doc', 'cn de an', 'chu tri tk', 'nguoi ve', 'thiet ke', 'lop phu dong',
      'nam thiet ke', 'don vi thiet ke', 'khung ten ban ve', 'ten cong trinh khong hien',
    ],
    keywords: ['khung ten', 'nhay ten', 'nguoi ky', 'ky duyet', 'giam doc', 'chu tri', 'nam tk', 'lop phu'],
    buildReply(ctx) {
      const ctxLine = ctx.activeSheetLabel
        ? `Tab 2D hiện đang chọn tờ: ${ctx.activeSheetLabel}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Mở Mục 1 (Thông tin Công trình & Khung tên) ở cột trái và cuộn xuống phần “Khung tên & Ký duyệt Bản vẽ (Chuẩn EVNCPC)”.',
          'Điền các ô: Đơn vị cấp trên (Tổng Công ty), Đơn vị thiết kế / PC, P. Giám đốc, CN Đề án, Chủ trì TK, Thiết kế và Năm TK (2020–2035). Khung tên trên tờ vector mẫu (TBA-… / DZTA-…) sẽ cập nhật tức thì qua lớp phủ động.',
          'Nếu thấy khung tên CHƯA nhảy tên, kiểm tra 4 nguyên nhân thật trong phần mềm: (1) Ô Đơn vị chỉ ghi đè khi bạn nhập KHÁC mặc định gốc (“TỔNG CÔNG TY ĐIỆN LỰC MIỀN TRUNG” / “CÔNG TY ĐIỆN LỰC QUẢNG NGÃI”); (2) Năm TK ngoài khoảng 2020–2035 sẽ không áp dụng; (3) Tờ phụ lục PL-01..PL-05 dùng khung tên lập trình riêng (nhận Tên trạm / Tên công trình ở đầu Mục 1); (4) Nếu vừa nạp trang mà manifest chưa tải xong, hãy bấm chuyển sang tờ khác rồi bấm lại tờ cần xem.',
        ],
        note: 'Khi xuất PDF A3 từ nút PDF A3 hoặc Xuất hồ sơ, toàn bộ tên người ký & đơn vị trên lớp phủ động được xuất đồng bộ vào PDF.',
        actions: [
          { label: 'Tới ô Ký duyệt Khung tên (Mục 1)', section: 'sec_1', selector: '#inp_sign_director', focus: true, mobileFallback: { tab: 'view2d', selector: '#cadSheetStrip' } },
          { label: 'Tới ô Đơn vị thiết kế (Mục 1)', section: 'sec_1', selector: '#inp_consultant', focus: true, mobileFallback: { tab: 'view2d', selector: '#cadSheetStrip' } },
          { label: 'Kiểm tra trên tab Bản vẽ 2D', tab: 'view2d', selector: '#cadSvgWrap' },
        ],
        followUps: [
          'Xem bộ 61 tờ bản vẽ mẫu và xuất PDF A3 ở đâu?',
          'Lưu nháp tên người ký sau khi tải lại trang thế nào?',
        ],
      };
    },
  },

  {
    id: 'export_files_excel',
    group: 'j',
    title: 'Xuất hồ sơ (Excel 21 sheet mở khóa · PDF · DXF · Word · GLB · JSON)',
    phrases: [
      'xuat excel', 'excel sua duoc', '21 sheet', '20 sheet', '17 sheet', 'mo khoa excel', 'o vang excel',
      'xuat ho so', 'xuat word', 'thuyet minh 1', 'thuyet minh 2', 'xuat glb',
      'tai file du toan', 'xuat file', 'dinh dang xuat', 'cong thuc song',
    ],
    keywords: ['excel', '21 sheet', '20 sheet', '17 sheet', 'xuat ho so', 'word', 'tm1', 'tm2', 'glb', 'json', 'o vang', 'mo khoa'],
    buildReply(ctx) {
      const ctxLine = ctx.mbaKva
        ? `Cấu hình sẵn sàng xuất: TBA ${ctx.mbaKva} kVA${ctx.tmdtText ? ` · TMĐT ${ctx.tmdtText}` : ''}.`
        : '';
      return {
        contextLine: ctxLine,
        steps: [
          'Bấm nút màu xanh “Xuất hồ sơ” ở góc trên phải thanh công cụ.',
          'Chọn “Dự toán Excel (21 sheet) (.xlsx)”: toàn bộ 21 sheet đều mở khóa (gồm DM_HaoPhi_ChiTiet + 3 sheet Data gốc: Data_BangLuong, Data_DM_HaoPhi, Data_GiaNhienLieu_CaMay), giữ nguyên công thức sống SUMIFS/INDEX/MATCH; sửa các ô nền vàng nhạt trên sheet chi tiết/Data gốc sẽ tự tính lại toàn bảng tới TMĐT.',
          'Các định dạng khác hỗ trợ ngay trong cùng menu: Bộ Bản vẽ A3 Vector (.pdf), Thuyết minh 1 — Giải pháp KT (.docx), Thuyết minh 2 — TCXD (.docx), Bản vẽ AutoCAD 1:1 mm (.dxf), Mô hình 3D (.glb) và File dự án rời (.json).',
          'Để nhập lại file đã lưu hoặc bóc tách dữ liệu, bấm nút “...” bên cạnh Xuất hồ sơ → Nhập hồ sơ (.pdf/.xlsx/.docx/.json).',
        ],
        note: 'Mẹo: khi mở Excel vừa tải về, nếu Excel hiện thanh vàng “Protected View”, bấm Enable Editing để sửa các ô vàng nhạt bình thường.',
        actions: [
          { label: 'Mở nút Xuất Excel (21 sheet)', openExportMenu: true, selector: '#btnExportExcel', focus: true },
          { label: 'Mở nút Xuất PDF A3 Vector', openExportMenu: true, selector: '#btnExportPdfDrawings' },
          { label: 'Mở nút Xuất Word TM1', openExportMenu: true, selector: '#btnExportDocx' },
        ],
        followUps: [
          'Các đơn giá còn thiếu sửa ở sheet nào trong Excel?',
          'Nhập cự ly vận chuyển để khớp Excel thế nào?',
          'Lưu nháp và khôi phục dự án ở đâu?',
        ],
      };
    },
  },

  {
    id: 'draft_save_restore',
    group: 'k',
    title: 'Lưu nháp, Khôi phục sau tải lại trang & Hoàn tác',
    phrases: [
      'luu nhap', 'tu dong luu', 'khoi phuc', 'tai lai trang', 'mat du lieu',
      'luu du an', 'hoan tac', 'ctrl s', 'ctrl z', 'mac dinh goc', 'xoa nhap',
      'chuyen sang may khac', 'nhap lai file json',
    ],
    keywords: ['luu nhap', 'luu', 'khoi phuc', 'hoan tac', 'redo', 'undo', 'mac dinh', 'tai lai', 'json'],
    buildReply() {
      return {
        contextLine: '',
        steps: [
          'Tự động lưu nháp: mỗi khi bạn sửa thông số (móng, vận chuyển, phụ tải, khung tên…), app tự lưu nháp vào bộ nhớ trình duyệt (localStorage) trên máy bạn.',
          'Lưu chủ động: bấm nút “Lưu” (phím tắt Ctrl+S) trên thanh trên cùng để xác nhận điểm lưu; trạng thái lưu xem tại nút “...” → Trạng thái lưu.',
          'Khôi phục sau tải lại trang (F5): mở lại trang trên cùng trình duyệt, app tự nạp lại đúng bản nháp gần nhất và hiện thông báo đã khôi phục.',
          'Hoàn tác / về mặc định: dùng Ctrl+Z / Ctrl+Y (tối đa 30 bước); bấm nút “Mặc định” ở tiêu đề từng Mục 1–4 để reset riêng mục đó, hoặc bấm “Mặc định gốc” ở đầu cột trái để xóa nháp và về cấu hình Preset ban đầu.',
          'Lưu mang sang máy khác: dùng Xuất hồ sơ → Tải file dự án rời (.json), sau đó nhập lại qua nút “...” → Nhập hồ sơ.',
        ],
        note: 'Bản nháp chỉ lưu cục bộ trên trình duyệt đang dùng; nếu xóa dữ liệu trình duyệt hoặc đổi máy, hãy tải sẵn file .json.',
        actions: [
          { label: 'Tới nút Lưu (Ctrl+S)', selector: '#btnQuickSave', focus: true },
          { label: 'Tới nút Mặc định gốc', selector: '#btnResetAllDefaults', mobileFallback: { selector: '#btnQuickSave' } },
          { label: 'Tải file dự án (.json)', openExportMenu: true, selector: '#btnSaveJsonTop' },
        ],
        followUps: [
          'Xuất hồ sơ Excel / PDF / Word ở đâu?',
          'Khung tên bản vẽ không nhảy tên thì sửa ở đâu?',
        ],
      };
    },
  },

  {
    id: 'warnings_limits_cabinet400',
    group: 'l',
    replyMood: 'warning',
    title: 'Cảnh báo Tủ >400 kVA & Kiểu trạm chưa có tờ mẫu 2026',
    phrases: [
      'tren 400 kva', 'tu tren 400', 'tu 400kva', '400kva', 'canh bao 400', 'vuot 400',
      'vi sao canh bao tu', 'khong co mau tu', 'tba 139', 'vo tu rieng',
      'tram gian chua co mau', 'kiosk chua co mau', 'chua co ban ve mau',
      'canh bao drc', 'gioi han phan mem', 'vuot tai trong tram treo',
    ],
    keywords: ['400kva', 'tba139', 'vo tu', 'canh bao', 'gioi han', 'drc', 'chua co mau', 'khong co mau'],
    buildReply(ctx) {
      const overTxt = ctx.mbaKva && ctx.mbaKva > 400
        ? `Hiện bạn đang chọn MBA ${ctx.mbaKva} kVA (> 400 kVA) nên cảnh báo vỏ tủ đang bật.`
        : (ctx.mbaKva ? `Hiện bạn đang chọn MBA ${ctx.mbaKva} kVA (${ctx.mbaKva <= 400 ? 'trong phạm vi mẫu vỏ tủ ≤400 kVA' : 'vượt 400 kVA'}).` : '');
      return {
        contextLine: overTxt,
        steps: [
          'Vì sao Tủ > 400 kVA có cảnh báo: bộ bản vẽ mẫu 2026 (TBA-139 đến TBA-139D) CHỈ có thiết kế vỏ tủ đến 400 kVA (thân 1200×1400×400 mm, nóc 1300 mm). App tuyệt đối KHÔNG mượn kích thước vỏ tủ 400 kVA cho máy 560–1600 kVA.',
          'Cách xử lý khi MBA > 400 kVA: vào Mục 3 nhập kích thước thực tế vào 3 ô Rộng tủ / Cao tủ / Sâu tủ (mm) (để 0 = app tự tính sơ bộ theo số lộ & cỡ MCCB), đồng thời lập bản vẽ gia công vỏ tủ riêng ngoài bộ TBA-139.',
          'Cảnh báo Trạm giàn 2 cột / Trạm bệt Kiosk: bộ mẫu 2026 chỉ gồm 5 biến thể trạm treo (Cột đơn, Cột đôi, Hình II, Cột đôi dọc, Trụ sắt). Khi chọn Trạm giàn hoặc Kiosk, app không tự bịa số hiệu TBA-xxx mà chỉ hiện tờ phụ lục PL và tờ tiếp địa/vỏ tủ áp dụng được.',
          'Cảnh báo tiếp địa mã cũ (RL/LR): nằm ngoài TBA-120..122A nên app giữ tờ phụ lục PL-05 thay vì gán nhầm mã mẫu.',
        ],
        note: 'Toàn bộ cảnh báo kỹ thuật & hồ sơ đều hiển thị tập trung ở mục “Quy chuẩn EVN (DRC)” cuối bảng Kết quả bên phải và thanh cảnh báo trên tab 2D CAD.',
        actions: [
          { label: 'Chỉnh kích thước tủ (Mục 3)', section: 'sec_3', selector: '#inp_cabinet_width_mm', focus: true, mobileFallback: { tab: 'view2d', selector: '#cadSampleWarnBanner' } },
          { label: 'Xem cảnh báo trên tab 2D CAD', tab: 'view2d', selector: '#cadSheetStrip' },
        ],
        followUps: [
          'Các đơn giá còn thiếu nhập ở ô nào?',
          'Xem bộ bản vẽ mẫu 61 tờ ở đâu?',
          'Chọn cấu hình cột đôi / trụ sắt ở đâu?',
        ],
      };
    },
  },

  {
    id: 'missing_prices_yellow_cells',
    group: 'l',
    replyMood: 'warning',
    title: 'Đơn giá / dữ kiện chưa có nguồn — Nhập ở ô nào & Ô vàng Excel',
    phrases: [
      'don gia con thieu', 'thieu don gia', 'chua co nguon', 'cho bo sung',
      'tai sao bang 0', 'o nao de nhap', 'o vang', 'van khuon bang 0', 'hao phi bang 0',
      'don gia vctc', 'don gia dat thua', 'gia dau hotline', 'khong tu bia',
    ],
    keywords: ['con thieu', 'thieu so lieu', 'cho bo sung', 'bang 0', 'don gia', 'o vang', 'chua co nguon', 'bia so'],
    buildReply() {
      return {
        contextLine: '',
        steps: [
          'Nguyên tắc của SubstationCAD 3D là KHÔNG tự bịa đơn giá, hao phí hay kích thước ngoài hồ sơ nguồn — chỗ nào thiếu dữ kiện gốc, app để 0 (hoặc giữ mức nền app) kèm cảnh báo màu cam để bạn tự nhập.',
          'Đơn giá Vận chuyển (cước cột/thép/dây, VCtmk theo định mức Thông tư 36/2022/TT-BCT chỉnh giá địa phương, VCTC thủ công, đất thừa AB.41433/42133, giá dầu & phí cầu đường Hotline): nhập trực tiếp ở tab Dự toán & Kinh tế → mục VẬN CHUYỂN VTTB.',
          'Đơn giá vật tư, thiết bị: sửa trực tiếp ở cột Đơn giá mua mới trên tab Bảng kê VTTB.',
          'Hao phí NC/MTC còn chờ bổ sung (BT chèn M200 AF.11213, ván khuôn AF.81122, đào thủ công TC-DAO-II/III, T4.4102/04/05/06) và các ô thông số vận chuyển: mở file Excel 21 sheet xuất ra → sửa trực tiếp các ô nền vàng nhạt trên sheet DM_HaoPhi_ChiTiet và Van_Chuyen (tất cả sheet đã mở khóa).',
        ],
        note: 'Riêng móng MTĐB-2a (DZTA-46C) và MTĐB-3a (DZTA-46D), kích thước hố đào ddat và ván khuôn m² chưa có trong bản chắt lọc nên app ghi rõ cảnh báo ngay dưới ô chọn móng.',
        actions: [
          { label: 'Mở ô nhập đơn giá Vận chuyển', tab: 'viewBudget', selector: '#budgetTransportSec' },
          { label: 'Mở Bảng kê VTTB sửa đơn giá', tab: 'viewBom', selector: '#bomContainer' },
          { label: 'Xuất Excel 21 sheet (ô vàng)', openExportMenu: true, selector: '#btnExportExcel' },
        ],
        followUps: [
          'Nhập cự ly vận chuyển ở đâu?',
          'Xuất Excel sửa được thế nào?',
          'Đào móng thủ công khác cơ giới chỗ nào?',
        ],
      };
    },
  },

  {
    id: 'view3d_controls',
    group: 'a',
    title: 'Điều khiển Mô hình 3D, Góc nhìn & Chụp ảnh 3D',
    phrases: [
      'mo hinh 3d', 'xoay 3d', 'goc nhin 3d', 'phim tat 3d', 'xuyen dat', 'cua tu',
      'nhiet mba', 'dong dien', 'chup anh 3d', 'can giua', 'xem mong 3d', 'soi thiet bi',
    ],
    keywords: ['3d', 'goc nhin', 'xoay', 'zoom', 'xuyen dat', 'chup 3d', 'camera', 'phim tat'],
    buildReply() {
      return {
        contextLine: '',
        steps: [
          'Mở tab Mô hình 3D: kéo chuột trái để xoay, kéo chuột phải để dịch chuyển (pan), cuộn chuột để phóng to/thu nhỏ.',
          'Đổi nhanh góc nhìn bằng ô Chọn góc nhìn 3D hoặc phím 1–8 (phím 8 xem Móng & Tiếp địa dưới đất, phím R căn giữa).',
          'Thanh công cụ dưới khung 3D cho phép bật/tắt: Nền Ngày/CAD Tối, Xuyên đất, mở Cửa Tủ, đóng/cắt FCO, Dòng điện, Nhiệt MBA, Cao trình, Khoảng cách An toàn, Cảnh quan.',
          'Bấm trực tiếp vào từng thiết bị trong 3D để mở thẻ soi thông số kỹ thuật; bấm Chụp 3D để lưu ảnh .PNG.',
        ],
        note: 'Muốn xuất mô hình 3D ra định dạng công nghiệp .GLB, mở menu Xuất hồ sơ → Mô hình 3D Công nghiệp (.glb).',
        actions: [
          { label: 'Mở tab Mô hình 3D', tab: 'view3d', selector: '#camPresetSelect' },
          { label: 'Bật chế độ Xuyên đất xem móng', tab: 'view3d', selector: '#togXray' },
        ],
        followUps: [
          'Bắt đầu nhanh quy trình 5 bước thế nào?',
          'Xem bộ bản vẽ mẫu 61 tờ ở đâu?',
        ],
      };
    },
  },
];

/**
 * Score user query against all KB entries.
 * Prefers longer, domain-specific phrases and applies targeted disambiguation.
 */
export function matchHelpIntent(rawQuery) {
  const q = normalizeVi(rawQuery);
  if (!q) return { entry: null, score: 0, suggestions: [] };

  const tokens = q.split(' ').filter((t) => t.length >= 2);
  const scored = HELP_KB.map((entry) => {
    let score = 0;

    for (const p of entry.phrases || []) {
      const np = normalizeVi(p);
      if (!np) continue;
      if (q === np) {
        score += 36;
      } else if (q.includes(np)) {
        // Longer specific phrases get higher weight
        score += 12 + Math.min(14, np.split(' ').length * 3);
      }
    }

    for (const kw of entry.keywords || []) {
      const nkw = normalizeVi(kw);
      if (!nkw) continue;
      if (q.includes(nkw)) {
        score += nkw.includes(' ') ? 7 : 4;
      } else if (tokens.includes(nkw)) {
        score += 4;
      }
    }

    return { entry, score };
  });

  // Explicit disambiguation rules for overlapping Vietnamese terms
  const byId = Object.fromEntries(scored.map((s) => [s.entry.id, s]));

  // "đào móng thủ công" / "cơ giới" -> foundation_method_tc (not transport VCTC)
  if ((q.includes('dao mong') || q.includes('dao dat') || q.includes('co gioi')) && (q.includes('thu cong') || q.includes('co gioi') || q.includes('bien phap'))) {
    byId.foundation_method_tc.score += 16;
  }
  // "móng" + "đề xuất" / "đổi móng" / "chiều cao cột" -> foundation_auto_manual
  if (q.includes('mong') && (q.includes('de xuat') || q.includes('doi') || q.includes('chieu cao') || q.includes('chung loai'))) {
    byId.foundation_auto_manual.score += 12;
  }
  // "4970" / "bậc hàng" vận chuyển -> legacy_4970_to_tt36 (explains replacement by TT36/2022/TT-BCT)
  if (q.includes('4970') || q.includes('bac hang')) {
    byId.legacy_4970_to_tt36.score += 24;
  }
  // "bảng lương" / "địa điểm" / "vùng lương" / "đơn giá nhân công" / "lương tối thiểu" -> location_wage_labor
  if (
    q.includes('bang luong') ||
    q.includes('dia diem') ||
    q.includes('vung luong') ||
    q.includes('luong toi thieu') ||
    q.includes('don gia nhan cong') ||
    q.includes('gia nhan cong') ||
    q.includes('4895') ||
    q.includes('cot 4') ||
    q.includes('cot 5') ||
    q.includes('cot 6') ||
    q.includes('cot 7') ||
    q.includes('tay tra') ||
    q.includes('ly son') ||
    (q.includes('nhan cong') && (q.includes('vung') || q.includes('tinh') || q.includes('quang ngai') || q.includes('2027') || q.includes('thay doi') || q.includes('4895') || q.includes('tt37')))
  ) {
    byId.location_wage_labor.score += 22;
  }
  // "vận chuyển" + "thủ công" / "cự ly" / "mốc" -> transport_config
  if ((q.includes('van chuyen') || q.includes('cu ly') || q.includes('vctc') || q.includes('vctmk')) && !q.includes('dao mong') && !q.includes('4970') && !q.includes('bac hang')) {
    byId.transport_config.score += 10;
  }
  // ">400 kVA" / "400kva" + "tủ" / "cảnh báo" -> warnings_limits_cabinet400
  if (q.includes('400kva') || (q.includes('400') && (q.includes('tu') || q.includes('canh bao') || q.includes('mau')))) {
    byId.warnings_limits_cabinet400.score += 18;
  }
  // "khung tên" / "không nhảy tên" -> titleblock_overlay
  if (q.includes('khung ten') || q.includes('nhay ten') || q.includes('nguoi ky')) {
    byId.titleblock_overlay.score += 16;
  }
  // "trụ sắt" / "cột thép" -> station_steel_pole
  if (q.includes('tru sat') || q.includes('cot sat') || q.includes('cot thep')) {
    byId.station_steel_pole.score += 16;
  }
  // "cột đôi" / "hình II" -> station_double_pole (unless specifically asking about móng or bản vẽ)
  if ((q.includes('cot doi') || q.includes('hinh ii')) && !q.includes('mong')) {
    byId.station_double_pole.score += 12;
  }
  // "xuất excel" / "17 sheet" / "sửa được" -> export_files_excel
  if (q.includes('excel') && (q.includes('xuat') || q.includes('sua') || q.includes('17') || q.includes('mo khoa'))) {
    byId.export_files_excel.score += 14;
  }
  // "61 tờ" / "bản vẽ mẫu" / "PDF" / "DXF" -> drawings_61_sheets
  if ((q.includes('61 to') || q.includes('ban ve') || q.includes('dxf') || q.includes('pdf')) && !q.includes('khung ten') && !q.includes('excel')) {
    byId.drawings_61_sheets.score += 10;
  }
  // "lưu nháp" / "khôi phục" / "tải lại" -> draft_save_restore
  if (q.includes('luu nhap') || (q.includes('khoi phuc') && !q.includes('mong')) || q.includes('tai lai')) {
    byId.draft_save_restore.score += 14;
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];
  const MIN_SCORE = 8;

  if (!top || top.score < MIN_SCORE) {
    const near = scored
      .filter((s) => s.score > 0)
      .slice(0, 3)
      .map((s) => s.entry);
    return { entry: null, score: top ? top.score : 0, suggestions: near };
  }

  return { entry: top.entry, score: top.score, suggestions: scored.slice(1, 4).map((s) => s.entry) };
}

function getStarterChipsForContext(ctx) {
  switch (ctx?.activeTab) {
    case 'viewBudget':
      return [
        'Bảng lương nhân công có tự thay đổi theo địa điểm không?',
        'Nhập cự ly vận chuyển ở đâu?',
        'Xuất Excel sửa được thế nào?',
        'Các đơn giá còn thiếu nhập ở ô nào?',
      ];
    case 'view2d':
      return [
        'Khung tên bản vẽ không nhảy tên thì sửa ở đâu?',
        'Xem bộ bản vẽ mẫu 61 tờ và xuất PDF/DXF?',
        'Tủ >400 kVA vì sao có cảnh báo?',
        'Lưu nháp và khôi phục sau tải lại trang?',
      ];
    case 'viewBom':
      return [
        'Chỉnh khối lượng & tồn kho trên Bảng kê VTTB?',
        'Nhập cự ly vận chuyển ở đâu?',
        'Xuất Excel 17 sheet thế nào?',
        'Móng tự đề xuất theo chiều cao cột thế nào?',
      ];
    default:
      return [
        'Nhập cự ly vận chuyển ở đâu?',
        'Móng tự đề xuất theo chiều cao cột thế nào?',
        'Khung tên bản vẽ không nhảy tên thì sửa ở đâu?',
        'Xuất Excel sửa được thế nào?',
      ];
  }
}

const TOPIC_SAMPLE_QUESTION = {
  quick_start: 'Bắt đầu nhanh quy trình 5 bước thế nào?',
  station_mba_params: 'Nhập thông số phụ tải và công suất MBA ở đâu?',
  station_steel_pole: 'Chọn trụ sắt / cột thép ở đâu?',
  station_double_pole: 'Chọn cấu hình cột đôi / hình II ở đâu?',
  foundation_auto_manual: 'Móng tự đề xuất theo chiều cao cột thế nào?',
  foundation_method_tc: 'Đào móng thủ công khác cơ giới chỗ nào?',
  location_wage_labor: 'Bảng lương nhân công có tự thay đổi theo địa điểm không?',
  legacy_4970_to_tt36: 'Quyết định 4970/QĐ-BCT đã được thay bằng Thông tư 36/2022/TT-BCT thế nào?',
  transport_config: 'Nhập cự ly vận chuyển ở đâu?',
  grounding_setup: 'Chọn hệ thống tiếp địa ở đâu?',
  bom_vttb: 'Sửa Bảng kê VTTB và tận dụng tồn kho ở đâu?',
  budget_norms: 'Xem Dự toán, TMĐT và cập nhật định mức ở đâu?',
  drawings_61_sheets: 'Xem bộ bản vẽ mẫu 61 tờ và xuất PDF/DXF ở đâu?',
  titleblock_overlay: 'Khung tên bản vẽ không nhảy tên thì sửa ở đâu?',
  export_files_excel: 'Xuất Excel sửa được thế nào?',
  draft_save_restore: 'Lưu nháp và khôi phục sau tải lại trang?',
  warnings_limits_cabinet400: 'Tủ >400 kVA vì sao có cảnh báo?',
  missing_prices_yellow_cells: 'Đơn giá còn thiếu nhập ở ô nào / ô vàng Excel?',
  view3d_controls: 'Các phím tắt và góc nhìn Mô hình 3D?',
};

function isReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

function isElementVisible(el) {
  if (!el) return false;
  const st = window.getComputedStyle(el);
  if (st.display === 'none' || st.visibility === 'hidden') return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 || rect.height > 0;
}

/**
 * Initialize and mount the offline SubstationCAD 3D Help Assistant widget.
 * @param {object} opts
 * @param {() => object} opts.getContext Live app state reader
 * @param {(msg: string) => void} [opts.showToast] Optional app toast notifier
 */
export function initHelpAssistant({ getContext, showToast } = {}) {
  if (typeof document === 'undefined') return null;
  if (document.getElementById('helpBotRoot')) return window.__SCAD_HELP_ASSISTANT__ || null;

  const readLiveContext = () => {
    try {
      const raw = typeof getContext === 'function' ? (getContext() || {}) : {};
      const activeTab = raw.activeTab || document.querySelector('.nav-tab.active')?.dataset?.tab || 'view3d';
      const stCode = raw.stationType || document.getElementById('inp_station_type')?.value || '';
      const fndMethod = raw.foundationMethod || document.getElementById('inp_foundation_method')?.value || 'CG';
      return {
        ...raw,
        activeTab,
        activeTabLabel: TAB_LABELS[activeTab] || 'Mô hình 3D',
        stationLabel: raw.stationLabel || STATION_LABELS[stCode] || '',
        foundationMethodLabel: fndMethod === 'TC'
          ? 'Thủ công (biến thể TC — đất II/III)'
          : 'Cơ giới — Máy đào (AB.25102)',
      };
    } catch {
      return { activeTab: 'view3d', activeTabLabel: 'Mô hình 3D' };
    }
  };

  // Mount container at end of <body>
  const root = document.createElement('div');
  root.id = 'helpBotRoot';
  root.className = 'scad-help-root';
  const waveUrl = escHtml(getMascotUrl('wave'));
  root.innerHTML = `
    <button
      type="button"
      id="helpBotFab"
      class="scad-help-fab"
      data-mascot-mood="wave"
      aria-label="Mở trợ lý hướng dẫn SubstationCAD 3D"
      title="Mở trợ lý hướng dẫn SubstationCAD 3D"
      aria-expanded="false"
      aria-controls="helpBotPanel"
    >
      <span class="scad-help-fab-ring" aria-hidden="true"></span>
      <span class="scad-help-fab-glow" aria-hidden="true"></span>
      <span class="scad-help-fab-media" aria-hidden="true">
        <img id="helpBotFabImg" class="scad-help-fab-img" src="${waveUrl}" alt="" aria-hidden="true" width="60" height="60" decoding="async" />
        <span class="scad-help-fallback-svg" aria-hidden="true">
          <svg viewBox="0 0 28 28" width="26" height="26" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M5 6.8C5 5.25 6.25 4 7.8 4H20.2C21.75 4 23 5.25 23 6.8V16.6C23 18.15 21.75 19.4 20.2 19.4H12.4L7.4 23.6C6.9 24.02 6.14 23.66 6.14 23V19.4H7.8C6.25 19.4 5 18.15 5 16.6V6.8Z" fill="rgba(255,255,255,0.16)" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M15.1 6.7L10.3 12.8H13.9L12.7 17.2L17.7 11.1H14.1L15.1 6.7Z" fill="#facc15" stroke="#ffffff" stroke-width="0.6" stroke-linejoin="round"/>
          </svg>
        </span>
      </span>
      <span class="scad-help-fab-tip" aria-hidden="true">Trợ lý hướng dẫn</span>
    </button>

    <section
      id="helpBotPanel"
      class="scad-help-panel"
      data-mascot-mood="wave"
      role="dialog"
      aria-label="Trợ lý hướng dẫn sử dụng SubstationCAD 3D"
      aria-hidden="true"
    >
      <header class="scad-help-head">
        <div class="scad-help-head-left">
          <span id="helpBotHeaderAvatar" class="scad-help-avatar" data-mascot-mood="wave" aria-hidden="true">
            <img id="helpBotHeaderImg" class="scad-help-avatar-img" src="${waveUrl}" alt="" aria-hidden="true" width="44" height="44" decoding="async" />
            <span class="scad-help-fallback-svg" aria-hidden="true">
              <svg viewBox="0 0 28 28" width="22" height="22" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M15.1 4.5L9.2 13.8H13.8L12.2 22.8L19.1 12.4H14.5L15.1 4.5Z" fill="#facc15" stroke="#1e3a8a" stroke-width="1.2" stroke-linejoin="round"/>
              </svg>
            </span>
          </span>
          <div class="scad-help-head-text">
            <h2 class="scad-help-title">Trợ lý SubstationCAD 3D</h2>
            <p class="scad-help-sub">Hướng dẫn sử dụng SubstationCAD 3D — chạy offline</p>
          </div>
        </div>
        <div class="scad-help-head-actions">
          <button type="button" id="helpBotClear" class="scad-help-icon-btn" title="Xóa hội thoại và về màn hình chào" aria-label="Xóa hội thoại">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
            </svg>
          </button>
          <button type="button" id="helpBotClose" class="scad-help-icon-btn" title="Đóng trợ lý (Esc)" aria-label="Đóng trợ lý">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      </header>

      <div id="helpBotMessages" class="scad-help-messages" role="log" aria-live="polite" aria-relevant="additions"></div>

      <form id="helpBotForm" class="scad-help-input-bar" autocomplete="off">
        <textarea
          id="helpBotInput"
          class="scad-help-textarea"
          rows="1"
          placeholder="Hỏi cách dùng (vận chuyển, móng, xuất Excel...)"
          aria-label="Nhập câu hỏi hướng dẫn sử dụng"
        ></textarea>
        <button type="submit" id="helpBotSend" class="scad-help-send" disabled aria-label="Gửi câu hỏi" title="Gửi (Enter)">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="22" y1="2" x2="11" y2="13"/>
            <polygon points="22 2 15 22 11 13 2 9 22 2"/>
          </svg>
        </button>
      </form>
    </section>
  `;
  document.body.appendChild(root);

  const fab = document.getElementById('helpBotFab');
  const fabImg = document.getElementById('helpBotFabImg');
  const panel = document.getElementById('helpBotPanel');
  const headerAvatar = document.getElementById('helpBotHeaderAvatar');
  const headerImg = document.getElementById('helpBotHeaderImg');
  const msgList = document.getElementById('helpBotMessages');
  const form = document.getElementById('helpBotForm');
  const input = document.getElementById('helpBotInput');
  const sendBtn = document.getElementById('helpBotSend');
  const closeBtn = document.getElementById('helpBotClose');
  const clearBtn = document.getElementById('helpBotClear');

  // Graceful fallback if mascot asset ever fails to load (zero broken icon, zero console errors)
  function wireImageFallback(imgEl, wrapEl) {
    if (!imgEl || !wrapEl) return;
    imgEl.addEventListener('error', () => {
      wrapEl.classList.add('is-img-fallback');
    });
    imgEl.addEventListener('load', () => {
      wrapEl.classList.remove('is-img-fallback');
    });
  }
  wireImageFallback(fabImg, fab.querySelector('.scad-help-fab-media'));
  wireImageFallback(headerImg, headerAvatar);

  let isOpen = false;
  let activeHighlightEl = null;
  let highlightTimer = null;
  let pendingReplyTimer = null;
  let currentPanelMood = 'wave';

  function swapMascotImg(imgEl, containerEl, mood) {
    const safeMood = MASCOT_MOODS.includes(mood) ? mood : 'wave';
    if (containerEl) containerEl.dataset.mascotMood = safeMood;
    if (!imgEl) return;
    const nextSrc = getMascotUrl(safeMood);
    if (imgEl.getAttribute('src') === nextSrc) return;
    if (isReducedMotion()) {
      imgEl.setAttribute('src', nextSrc);
      return;
    }
    imgEl.classList.add('is-swapping');
    setTimeout(() => {
      imgEl.setAttribute('src', nextSrc);
      requestAnimationFrame(() => imgEl.classList.remove('is-swapping'));
    }, 90);
  }

  function setPanelMood(mood) {
    const safeMood = MASCOT_MOODS.includes(mood) ? mood : 'wave';
    currentPanelMood = safeMood;
    panel.dataset.mascotMood = safeMood;
    swapMascotImg(headerImg, headerAvatar, safeMood);
  }

  function setFabMood(mood) {
    swapMascotImg(fabImg, fab, mood);
  }

  function cancelPendingReply() {
    if (pendingReplyTimer) {
      clearTimeout(pendingReplyTimer);
      pendingReplyTimer = null;
    }
    const typingRow = document.getElementById('helpBotTypingRow');
    if (typingRow) typingRow.remove();
  }

  function clearHighlight() {
    if (highlightTimer) {
      clearTimeout(highlightTimer);
      highlightTimer = null;
    }
    if (activeHighlightEl) {
      activeHighlightEl.classList.remove('scad-help-highlight');
      activeHighlightEl = null;
    }
  }

  function applyHighlight(el, shouldFocus = false) {
    if (!el) return;
    clearHighlight();
    activeHighlightEl = el;
    try {
      el.scrollIntoView({
        behavior: isReducedMotion() ? 'auto' : 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    } catch {
      try { el.scrollIntoView(); } catch { /* ignore */ }
    }
    el.classList.add('scad-help-highlight');
    if (shouldFocus && typeof el.focus === 'function') {
      setTimeout(() => {
        try {
          el.focus({ preventScroll: true });
        } catch {
          try { el.focus(); } catch { /* ignore */ }
        }
      }, 160);
    }
    highlightTimer = setTimeout(() => {
      if (activeHighlightEl === el) {
        el.classList.remove('scad-help-highlight');
        activeHighlightEl = null;
      }
      highlightTimer = null;
    }, 3400);
  }

  function runQuickAction(action) {
    if (!action) return;
    let targetAct = action;

    // Mascot points to guide user toward the highlighted control
    setPanelMood('point');

    // On mobile narrow screens, close the assistant first so user sees the target cleanly
    if (window.innerWidth <= 640 && isOpen) {
      setOpen(false, false);
    }

    // Check if action points into left sidebar while left sidebar is hidden on narrow screens (<= 680px)
    const panelLeft = document.querySelector('.panel-left');
    const needsLeftSidebar = Boolean(targetAct.section) || (targetAct.selector && panelLeft?.querySelector(targetAct.selector));
    if (needsLeftSidebar && panelLeft) {
      const leftHiddenByMedia = window.getComputedStyle(panelLeft).display === 'none';
      if (leftHiddenByMedia) {
        if (targetAct.mobileFallback) {
          targetAct = { ...targetAct.mobileFallback, focus: targetAct.focus };
        } else {
          showToast?.('Mục nhập cột trái hiển thị ở màn hình rộng / máy tính. Bạn có thể xem nhanh trên các tab chính.');
          return;
        }
      } else if (panelLeft.classList.contains('collapsed')) {
        document.getElementById('btnToggleLeft')?.click();
      }
    }

    // Switch tab if requested
    if (targetAct.tab) {
      const tabBtn = document.querySelector(`.nav-tab[data-tab="${targetAct.tab}"]`);
      if (tabBtn && !tabBtn.classList.contains('active')) {
        tabBtn.click();
      }
    }

    // Open collapsible section in left sidebar if requested
    if (targetAct.section) {
      const secEl = document.getElementById(targetAct.section);
      if (secEl && secEl.tagName === 'DETAILS') {
        secEl.open = true;
      }
    }

    // Open Export dropdown menu if requested
    if (targetAct.openExportMenu) {
      document.getElementById('moreDropdown')?.classList.add('hidden');
      const expMenu = document.getElementById('exportDropdown');
      if (expMenu) {
        expMenu.classList.remove('hidden');
      }
    }

    // Locate target after tab/section layout settles (extra beat after tab animation)
    const delay = targetAct.tab ? 220 : 60;
    setTimeout(() => {
      let el = targetAct.selector ? document.querySelector(targetAct.selector) : null;
      // Fallback: if exact selector isn't visible/mounted, try section or active tab pane
      if (!el || !isElementVisible(el)) {
        if (targetAct.mobileFallback?.selector) {
          if (targetAct.mobileFallback.tab) {
            document.querySelector(`.nav-tab[data-tab="${targetAct.mobileFallback.tab}"]`)?.click();
          }
          setTimeout(() => {
            const fbEl = document.querySelector(targetAct.mobileFallback.selector);
            if (fbEl) applyHighlight(fbEl, Boolean(targetAct.focus));
          }, 200);
          return;
        }
        if (targetAct.section) {
          el = document.getElementById(targetAct.section);
        } else if (targetAct.tab) {
          el = document.getElementById(targetAct.tab);
        }
      }
      if (el) {
        applyHighlight(el, Boolean(targetAct.focus));
        if (targetAct.tab) {
          setTimeout(() => {
            try {
              el.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' });
            } catch { /* ignore */ }
          }, 160);
        }
      }
    }, delay);
  }

  function scrollToMessage(targetEl = null) {
    requestAnimationFrame(() => {
      if (targetEl && targetEl.offsetHeight > msgList.clientHeight * 0.72) {
        msgList.scrollTop = Math.max(0, targetEl.offsetTop - 10);
      } else {
        msgList.scrollTop = msgList.scrollHeight;
      }
    });
  }

  function appendUserMessage(text) {
    const row = document.createElement('div');
    row.className = 'scad-help-msg scad-help-msg-user';
    const bubble = document.createElement('div');
    bubble.className = 'scad-help-bubble scad-help-bubble-user';
    // XSS-safe: textContent preserves newlines via CSS white-space: pre-wrap
    bubble.textContent = text;
    row.appendChild(bubble);
    msgList.appendChild(row);
    scrollToMessage();
  }

  function createInlineAvatar(mood, sizeClass = '') {
    const wrap = document.createElement('span');
    wrap.className = `scad-help-mini-avatar ${sizeClass}`.trim();
    wrap.setAttribute('aria-hidden', 'true');
    const img = document.createElement('img');
    img.src = getMascotUrl(mood);
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.decoding = 'async';
    img.addEventListener('error', () => wrap.classList.add('is-img-fallback'));
    const fb = document.createElement('span');
    fb.className = 'scad-help-fallback-svg';
    fb.setAttribute('aria-hidden', 'true');
    fb.innerHTML = '<svg viewBox="0 0 28 28" width="16" height="16" fill="none"><path d="M15.1 4.5L9.2 13.8H13.8L12.2 22.8L19.1 12.4H14.5L15.1 4.5Z" fill="#facc15" stroke="#1e3a8a" stroke-width="1.3" stroke-linejoin="round"/></svg>';
    wrap.appendChild(img);
    wrap.appendChild(fb);
    return wrap;
  }

  function appendTypingIndicator() {
    const existing = document.getElementById('helpBotTypingRow');
    if (existing) existing.remove();
    const row = document.createElement('div');
    row.id = 'helpBotTypingRow';
    row.className = 'scad-help-msg scad-help-msg-bot scad-help-msg-typing';
    row.appendChild(createInlineAvatar('thinking'));

    const bubble = document.createElement('div');
    bubble.className = 'scad-help-bubble scad-help-bubble-typing';
    bubble.innerHTML = `
      <span class="scad-help-typing-label">Đang tìm hướng dẫn</span>
      <span class="scad-help-typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>
    `;
    row.appendChild(bubble);
    msgList.appendChild(row);
    scrollToMessage();
  }

  function appendAssistantCard({ title, contextLine, intro, steps, note, actions, followUps, intentId, mood = 'thumbs_up', isWelcome = false }) {
    const row = document.createElement('div');
    row.className = 'scad-help-msg scad-help-msg-bot';
    if (intentId) row.dataset.intent = intentId;
    row.dataset.mascotMood = mood;

    if (!isWelcome) {
      row.appendChild(createInlineAvatar(mood));
    }

    const bubble = document.createElement('div');
    bubble.className = 'scad-help-bubble scad-help-bubble-bot';

    if (isWelcome) {
      const hero = document.createElement('div');
      hero.className = 'scad-help-welcome-hero';
      hero.appendChild(createInlineAvatar('wave', 'scad-help-welcome-mascot'));
      const heroText = document.createElement('div');
      heroText.className = 'scad-help-welcome-text';
      if (title) {
        const h = document.createElement('div');
        h.className = 'scad-help-card-title';
        h.textContent = title;
        heroText.appendChild(h);
      }
      if (contextLine) {
        const ctxEl = document.createElement('div');
        ctxEl.className = 'scad-help-ctx-pill';
        ctxEl.textContent = contextLine;
        heroText.appendChild(ctxEl);
      }
      hero.appendChild(heroText);
      bubble.appendChild(hero);
    } else {
      if (title) {
        const h = document.createElement('div');
        h.className = 'scad-help-card-title';
        h.textContent = title;
        bubble.appendChild(h);
      }

      if (contextLine) {
        const ctxEl = document.createElement('div');
        ctxEl.className = 'scad-help-ctx-pill';
        ctxEl.textContent = contextLine;
        bubble.appendChild(ctxEl);
      }
    }

    if (intro) {
      const p = document.createElement('p');
      p.className = 'scad-help-intro';
      p.textContent = intro;
      bubble.appendChild(p);
    }

    if (Array.isArray(steps) && steps.length) {
      const ol = document.createElement('ol');
      ol.className = 'scad-help-steps';
      steps.forEach((st) => {
        const li = document.createElement('li');
        li.textContent = st;
        ol.appendChild(li);
      });
      bubble.appendChild(ol);
    }

    if (note) {
      const n = document.createElement('div');
      n.className = 'scad-help-note';
      n.textContent = note;
      bubble.appendChild(n);
    }

    if (Array.isArray(actions) && actions.length) {
      const actWrap = document.createElement('div');
      actWrap.className = 'scad-help-actions';
      actions.slice(0, 3).forEach((act) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'scad-help-act-btn';
        btn.innerHTML = `<span>${escHtml(act.label)}</span><span aria-hidden="true">→</span>`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          runQuickAction(act);
        });
        actWrap.appendChild(btn);
      });
      bubble.appendChild(actWrap);
    }

    if (Array.isArray(followUps) && followUps.length) {
      const chipWrap = document.createElement('div');
      chipWrap.className = 'scad-help-chips';
      followUps.slice(0, 4).forEach((qText) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'scad-help-chip';
        chip.textContent = qText;
        chip.addEventListener('click', () => handleUserQuery(qText));
        chipWrap.appendChild(chip);
      });
      bubble.appendChild(chipWrap);
    }

    row.appendChild(bubble);
    msgList.appendChild(row);
    scrollToMessage(row);
  }

  function renderWelcome() {
    cancelPendingReply();
    msgList.innerHTML = '';
    setPanelMood('wave');
    const ctx = readLiveContext();
    const ctxParts = [];
    if (ctx.activeTabLabel) ctxParts.push(`Tab: ${ctx.activeTabLabel}`);
    if (ctx.stationLabel) ctxParts.push(ctx.stationLabel);
    if (ctx.mbaKva) ctxParts.push(`MBA ${ctx.mbaKva} kVA`);
    if (ctx.foundationCode) ctxParts.push(`Móng ${ctx.foundationCode}`);
    if (ctx.haulKm !== undefined && ctx.haulKm !== null) ctxParts.push(`VC ${ctx.haulKm} km`);

    appendAssistantCard({
      intentId: 'welcome',
      mood: 'wave',
      isWelcome: true,
      title: 'Xin chào! Tôi là Trợ lý hướng dẫn SubstationCAD 3D',
      contextLine: ctxParts.length ? `Trạng thái hiện tại: ${ctxParts.join(' · ')}` : '',
      intro: 'Tôi chạy hoàn toàn offline ngay trên trình duyệt để hướng dẫn thao tác phần mềm (nhập thông số, chọn cột/móng, vận chuyển, bản vẽ 61 tờ, khung tên, xuất Excel/PDF/DXF/Word). Chọn gợi ý bên dưới hoặc gõ câu hỏi (có dấu hay không dấu đều hiểu):',
      followUps: getStarterChipsForContext(ctx),
    });
  }

  function deliverAssistantReply(clean) {
    const ctx = readLiveContext();
    const { entry, suggestions } = matchHelpIntent(clean);
    const replyMood = classifyReplyMood(entry);
    setPanelMood(replyMood);

    if (entry) {
      const built = entry.buildReply(ctx);
      appendAssistantCard({
        intentId: entry.id,
        mood: replyMood,
        title: entry.title,
        contextLine: built.contextLine,
        intro: built.intro,
        steps: built.steps,
        note: built.note,
        actions: built.actions,
        followUps: built.followUps,
      });
    } else {
      const chipQuestions = suggestions.length
        ? suggestions.map((e) => TOPIC_SAMPLE_QUESTION[e.id] || e.title)
        : getStarterChipsForContext(ctx).slice(0, 3);
      appendAssistantCard({
        intentId: 'fallback',
        mood: 'surprised',
        title: 'Chưa nhận diện rõ thao tác trong phần mềm',
        intro: 'Trợ lý này chỉ hướng dẫn thao tác sử dụng phần mềm SubstationCAD 3D (chạy offline), không tư vấn thiết kế tự do hay suy đoán tính năng ngoài phần mềm. Bạn thử chọn một câu hỏi gần nhất dưới đây:',
        followUps: chipQuestions,
      });
    }
  }

  function handleUserQuery(rawText) {
    const clean = String(rawText || '').trim();
    if (!clean) return;
    preloadMascotAssets();
    cancelPendingReply();
    appendUserMessage(clean);

    // Respect prefers-reduced-motion: skip artificial thinking wait & bouncing dots
    if (isReducedMotion()) {
      deliverAssistantReply(clean);
      return;
    }

    setPanelMood('thinking');
    appendTypingIndicator();
    pendingReplyTimer = setTimeout(() => {
      pendingReplyTimer = null;
      const typingRow = document.getElementById('helpBotTypingRow');
      if (typingRow) typingRow.remove();
      deliverAssistantReply(clean);
    }, THINKING_DELAY_MS);
  }

  function syncInputUi() {
    const hasText = input.value.trim().length > 0;
    sendBtn.disabled = !hasText;
    input.style.height = 'auto';
    input.style.height = `${Math.min(104, Math.max(36, input.scrollHeight))}px`;
  }

  function setOpen(nextOpen, restoreFocus = true) {
    isOpen = Boolean(nextOpen);
    panel.classList.toggle('is-open', isOpen);
    panel.setAttribute('aria-hidden', String(!isOpen));
    fab.classList.toggle('is-open', isOpen);
    fab.setAttribute('aria-expanded', String(isOpen));
    fab.setAttribute('aria-label', isOpen ? 'Đóng trợ lý hướng dẫn' : 'Mở trợ lý hướng dẫn SubstationCAD 3D');

    // Update FAB pose: pointing left toward workspace/panel when open, waving hello when closed
    setFabMood(isOpen ? 'point' : 'wave');

    if (isOpen) {
      preloadMascotAssets();
      if (!msgList.children.length) {
        renderWelcome();
      } else if (currentPanelMood === 'thinking' || pendingReplyTimer) {
        // Never reopen stuck in thinking state
        cancelPendingReply();
        setPanelMood('wink');
      } else if (msgList.children.length > 1) {
        // Reopening existing conversation: friendly wink ready state
        setPanelMood('wink');
      }
      setTimeout(() => {
        try { input.focus(); } catch { /* ignore */ }
      }, isReducedMotion() ? 20 : 210);
    } else {
      cancelPendingReply();
      if (currentPanelMood === 'thinking') {
        setPanelMood('wave');
      }
      if (restoreFocus) {
        try { fab.focus(); } catch { /* ignore */ }
      }
    }
  }

  // Preload all 6 same-origin mascot expressions lazily on first hover/focus of FAB
  fab.addEventListener('pointerenter', preloadMascotAssets, { once: true });
  fab.addEventListener('focus', preloadMascotAssets, { once: true });

  // Events
  fab.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(!isOpen, true);
  });

  closeBtn.addEventListener('click', () => setOpen(false, true));

  clearBtn.addEventListener('click', () => {
    renderWelcome();
    try { input.focus(); } catch { /* ignore */ }
  });

  input.addEventListener('input', syncInputUi);

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      const val = input.value.trim();
      if (!val) return;
      input.value = '';
      syncInputUi();
      handleUserQuery(val);
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = input.value.trim();
    if (!val) return;
    input.value = '';
    syncInputUi();
    handleUserQuery(val);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) {
      e.stopPropagation();
      setOpen(false, true);
    }
  });

  const api = {
    open: () => setOpen(true),
    close: () => setOpen(false, true),
    clear: renderWelcome,
    ask: (q) => {
      if (!isOpen) setOpen(true);
      handleUserQuery(q);
    },
    matchIntent: matchHelpIntent,
  };
  window.__SCAD_HELP_ASSISTANT__ = api;
  return api;
}
