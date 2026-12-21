/**
 * SubstationCAD 3D — Giao diện dùng chung cho Mục 1, 3, 4, 5 & Nạp bảng lương Excel (.xlsx).
 * Phong cách trắng điện lực EVNCPC, responsive trên mobile 390×844 (cuộn trong bảng, 0 tràn ngang).
 */

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtVnd(n) {
  const x = Math.round(Number(n) || 0);
  return `${x.toLocaleString('vi-VN')} đ`;
}

function fmtSignedVnd(n) {
  const x = Math.round(Number(n) || 0);
  if (x === 0) return '0 đ';
  return `${x > 0 ? '+' : ''}${x.toLocaleString('vi-VN')} đ`;
}

function fmtSignedPct(p) {
  const x = Number(p) || 0;
  if (Math.abs(x) < 0.005) return '0,00%';
  return `${x > 0 ? '+' : ''}${x.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

function closeBackdrop(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

function openBackdrop(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
  return el;
}

// ---------------------------------------------------------------------------
// MỤC 1 — Modal Kiểm tra dữ liệu trước khi xuất / xem trước
// ---------------------------------------------------------------------------
export function showPreflightModal(report, { onJump, onProceedAnyway } = {}) {
  const modal = openBackdrop('preflightModal');
  if (!modal) return;
  const titleEl = document.getElementById('preflightModalTitle');
  const bodyEl = document.getElementById('preflightModalBody');
  const btnProceed = document.getElementById('btnPreflightProceed');
  const btnClose = document.getElementById('btnClosePreflightModal');
  const btnCloseFoot = document.getElementById('btnPreflightClose');

  const errs = Array.isArray(report?.blocking_errors) ? report.blocking_errors : [];
  const warns = Array.isArray(report?.warnings) ? report.warnings : [];
  const kindLabel = String(report?.export_kind || 'hồ sơ').toUpperCase();

  if (titleEl) {
    titleEl.textContent = errs.length
      ? `Chặn xuất ${kindLabel} — Phát hiện ${errs.length} lỗi cần sửa`
      : `Cảnh báo trước khi xuất ${kindLabel} (${warns.length} lưu ý)`;
  }

  const renderItem = (it, isErr) => `
    <div class="qf-issue ${isErr ? 'qf-issue-err' : 'qf-issue-warn'}" data-qf-sel="${esc(it.selector)}" data-qf-tab="${esc(it.tab)}" data-qf-scope="${esc(it.scope || 'tab')}" role="button" tabindex="0" title="Bấm để nhảy tới đúng ô sửa">
      <div class="qf-issue-head">
        <span class="qf-badge ${isErr ? 'qf-badge-err' : 'qf-badge-warn'}">${isErr ? 'LỖI CHẶN' : 'CẢNH BÁO'}</span>
        <strong>${esc(it.location)} — ${esc(it.field_label)}</strong>
        <span class="qf-jump-hint">Nhảy tới ô →</span>
      </div>
      <div class="qf-issue-msg">${esc(it.message)}</div>
      <div class="qf-issue-meta">
        <span>Giá trị hiện tại: <code>${esc(it.current_value)}</code></span>
        <span>Cách sửa: <em>${esc(it.how_to_fix)}</em></span>
      </div>
    </div>
  `;

  if (bodyEl) {
    bodyEl.innerHTML = `
      <div class="qf-summary-note ${errs.length ? 'is-err' : 'is-warn'}">
        ${errs.length
          ? `Không thể xuất hoặc xem trước <strong>${esc(kindLabel)}</strong> khi còn <strong>${errs.length} lỗi chặn</strong>. Bấm vào từng dòng lỗi để nhảy thẳng tới ô cần sửa, sửa xong rồi bấm xuất lại.`
          : `Không có lỗi chặn, nhưng có <strong>${warns.length} cảnh báo</strong> cần bạn lưu ý trước khi tải file.`}
      </div>
      ${errs.length ? `<div class="qf-sec-title">Danh sách lỗi chặn (${errs.length})</div><div class="qf-list">${errs.map((e) => renderItem(e, true)).join('')}</div>` : ''}
      ${warns.length ? `<div class="qf-sec-title" style="margin-top:10px;">Cảnh báo không chặn (${warns.length})</div><div class="qf-list">${warns.map((w) => renderItem(w, false)).join('')}</div>` : ''}
      ${report?.rules_note ? `<div class="qf-rules-box"><strong>Quy tắc kiểm tra:</strong> ${esc(report.rules_note)}</div>` : ''}
    `;

    bodyEl.querySelectorAll('.qf-issue').forEach((card) => {
      const triggerJump = () => {
        closeBackdrop('preflightModal');
        onJump?.({
          tab: card.dataset.qfTab || 'viewBudget',
          selector: card.dataset.qfSel || '',
          scope: card.dataset.qfScope || 'tab',
        });
      };
      card.addEventListener('click', triggerJump);
      card.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          triggerJump();
        }
      });
    });
  }

  if (btnProceed) {
    if (errs.length === 0 && typeof onProceedAnyway === 'function') {
      btnProceed.style.display = 'inline-flex';
      btnProceed.onclick = () => {
        closeBackdrop('preflightModal');
        onProceedAnyway();
      };
    } else {
      btnProceed.style.display = 'none';
    }
  }
  const doClose = () => closeBackdrop('preflightModal');
  if (btnClose) btnClose.onclick = doClose;
  if (btnCloseFoot) btnCloseFoot.onclick = doClose;
}

// ---------------------------------------------------------------------------
// MỤC 3 — Modal Nhật ký thay đổi dự toán trong phiên
// ---------------------------------------------------------------------------
export function showChangeLogModal(entries, { onClear } = {}) {
  openBackdrop('changeLogModal');
  const bodyEl = document.getElementById('changeLogModalBody');
  const btnClear = document.getElementById('btnClearChangeLog');
  const btnClose = document.getElementById('btnCloseChangeLogModal');
  const btnFootClose = document.getElementById('btnChangeLogDone');

  const rows = Array.isArray(entries) ? entries : [];
  if (bodyEl) {
    bodyEl.innerHTML = `
      <div class="qf-rules-box" style="margin-bottom:10px;">
        <strong>Phạm vi lưu trữ:</strong> Nhật ký chỉ lưu tạm trong <strong>phiên hiện tại</strong> (RAM + <code>sessionStorage</code>) — <strong>KHÔNG lưu theo tài khoản, KHÔNG gửi lên server</strong>. Tổng số dòng: <strong>${rows.length}</strong>.
      </div>
      ${rows.length === 0
        ? `<div class="qf-empty">Chưa có thay đổi dự toán nào được ghi nhận trong phiên này. Hãy thử đổi địa điểm, cự ly vận chuyển, đơn giá hoặc cấu hình trạm.</div>`
        : `<div class="table-scroll table-auto-h" style="max-height:58vh;">
            <table class="data-table qf-log-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Trường thay đổi</th>
                  <th>Giá trị trước → sau</th>
                  <th class="num">TMĐT trước → sau</th>
                  <th class="num">Chênh lệch</th>
                  <th>Nguyên nhân</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map((e) => {
                  const dCls = e.delta > 0 ? 'qf-delta-up' : (e.delta < 0 ? 'qf-delta-dn' : 'qf-delta-zero');
                  return `
                    <tr>
                      <td style="font-family:var(--font-mono);white-space:nowrap;">${esc(e.time)}</td>
                      <td><strong>${esc(e.field_label)}</strong></td>
                      <td><span class="qf-val-old">${esc(e.before)}</span> → <span class="qf-val-new">${esc(e.after)}</span></td>
                      <td class="num" style="white-space:nowrap;">${fmtVnd(e.tmdt_before)} → <strong>${fmtVnd(e.tmdt_after)}</strong></td>
                      <td class="num ${dCls}" style="white-space:nowrap;"><strong>${fmtSignedVnd(e.delta)}</strong><br/><small>${fmtSignedPct(e.delta_pct)}</small></td>
                      <td>${esc(e.cause)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>`
      }
    `;
  }

  if (btnClear) {
    btnClear.disabled = rows.length === 0;
    btnClear.onclick = () => onClear?.();
  }
  const doClose = () => closeBackdrop('changeLogModal');
  if (btnClose) btnClose.onclick = doClose;
  if (btnFootClose) btnFootClose.onclick = doClose;
}

// ---------------------------------------------------------------------------
// MỤC 4 — Modal Danh mục căn cứ pháp lý & trạng thái hiệu lực
// ---------------------------------------------------------------------------
export function showLegalModal(legalStatus, allDocs, { onJump, dm38 } = {}) {
  openBackdrop('legalModal');
  const bodyEl = document.getElementById('legalModalBody');
  const btnClose = document.getElementById('btnCloseLegalModal');
  const btnDone = document.getElementById('btnLegalDone');
  const ls = legalStatus || {};
  const docs = Array.isArray(allDocs) && allDocs.length ? allDocs : (ls.documents || []);
  const alerts = Array.isArray(ls.alerts) ? ls.alerts : [];

  const statusPill = (st, lbl) => {
    const map = {
      active: 'qf-badge-ok',
      verify_needed: 'qf-badge-warn',
      superseded: 'qf-badge-arch',
      expired: 'qf-badge-err',
    };
    return `<span class="qf-badge ${map[st] || 'qf-badge-arch'}">${esc(lbl || st)}</span>`;
  };

  const dmMeta = dm38?.meta || {};
  const dmRef = dm38?.reference || {};
  const dmWarns = (Array.isArray(ls.dm38_warnings) && ls.dm38_warnings.length) ? ls.dm38_warnings : (dmMeta.source_warnings || []);
  const fmtN = (v) => (v === null || v === undefined || v === '') ? '—' : Number(v).toLocaleString('vi-VN', { maximumFractionDigits: 4 });
  const rowTrace = (r) => `${esc(r.source_sheet || '')}${r.source_row ? ' · hàng ' + esc(r.source_row) : ' · hàng gốc: dm38-chat-loc.md'}`;
  const dm38Html = () => {
    if (!dm38) return '';
    const sheets = dmMeta.sheets_inventory_30 || [];
    const tierLbl = {
      uu_tien: 'Ưu tiên',
      uu_tien_trich_tiep: 'Ưu tiên trích tiếp',
      reference: 'Reference',
      chua_dung: 'Chưa dùng',
      legacy: 'Legacy (cũ)',
      draft_not_used: 'Dự thảo (loại trừ)',
    };
    const dgdz = dmRef.dgdz36_audit || {};
    const dgdzRows = dgdz.rows || dmRef.dmdz36_load_unload || [];
    const dgdzCounts = dgdz.counts_by_kind || {};
    const xdcb17 = dmRef.xdcb_17_rows_audit || {};
    const ctxdEv = dmRef.meta?.ctxd_evidence || {};
    const machMap = dmRef.machine_mapping_audit || [];
    const tbaMap = dmRef.tba_dz_mapping_audit || [];
    const steelRef = dmRef.steel_makem_reference || [];
    const matHtxl = dmRef.materials_htxl || [];
    const giavuaRows = dmRef.giavua_note || [];
    const amList = dmRef.transport_am_groups || [];
    const xdcbList = dmRef.xdcb_tt38_norms || [];
    return `
      <details class="norm-details" style="margin-top:10px;">
        <summary><strong>Đối chiếu DATA-DM38-2026.xlsx / TT38-2026 (30 sheet · ${amList.length}/16 AM · ${esc(dgdz.extracted_rows ?? dgdzRows.length)}/${esc(dgdz.expected_total_rows ?? 75)} DGDZ36 · ${esc(xdcb17.extracted_count ?? xdcbList.length)}/${esc(xdcb17.expected_count ?? 17)} AB/AF · reference_only)</strong></summary>
        <div class="norm-details-body">
          ${dmWarns.map((w) => `<div class="qf-summary-note is-warn" style="margin:6px 0;"><strong>${esc(w.title)}</strong> — ${esc(w.message)} <em>(${esc(w.source_sheet)}${w.source_row ? ', hàng ' + esc(w.source_row) : ''})</em></div>`).join('')}
          <div class="qf-sec-title">1. Vận chuyển AM.* (chi phi vc VL · ${amList.length}/16 dòng lẻ hàng 11–41) &amp; 5 hệ số cấp đường</div>
          <div class="table-scroll table-auto-h" style="max-height:30vh;"><table class="data-table" style="font-size:11.2px;"><thead><tr><th>Hàng</th><th>Mã</th><th>Nhóm</th><th>ĐVT</th><th class="num">≤1 km</th><th class="num">≤10 km</th><th class="num">≤60 km</th><th class="num">&gt;60 km</th><th>Ghi chú</th></tr></thead><tbody>
            ${amList.map((r) => {
              const b = r.brackets || {};
              return `<tr><td>${esc(r.source_row)}</td><td><code>${esc(r.code_range)}</code></td><td>${esc(r.material_group)}</td><td>${esc(r.unit || r.orig_unit)}</td><td class="num">${fmtN(b.le_1km)}</td><td class="num">${fmtN(b.le_10km)}</td><td class="num">${fmtN(b.le_60km)}</td><td class="num">${fmtN(b.gt_60km)}</td><td>${esc(r.reason || r.status)}</td></tr>`;
            }).join('')}
          </tbody></table></div>
          <div style="font-size:11.1px;color:#475569;margin:4px 0 8px;">
            Hệ số cấp đường 1–5 (chi phi vc VL hàng 8–9 — <em>reference_only</em>): ${(dmRef.road_class_coeffs || []).map((c) => `${esc(c.road_class_label || ('Cấp ' + c.level))}: ${fmtN(c.coeff)}`).join(' · ')}.
            ${ctxdEv.sample_code ? `Bằng chứng <code>${esc(ctxdEv.source_sheet)}</code> hàng ${esc(ctxdEv.sample_row)}: <code>${esc(ctxdEv.sample_code)}</code> (${esc(ctxdEv.sample_formula)}).` : ''}
            ${dmRef.meta?.formula_rule_am ? ` Công thức: ${esc(dmRef.meta.formula_rule_am)}.` : ''}
          </div>
          <div class="qf-sec-title">Trọng lượng cột BTLT (chi phi vc VL) — đã đồng bộ POLE_SPECS</div>
          <div class="table-scroll table-auto-h"><table class="data-table" style="font-size:11.4px;"><thead><tr><th>Cột</th><th class="num">DM38 (kg)</th><th class="num">App cũ (kg)</th><th class="num">Chênh</th><th>Nguồn</th></tr></thead><tbody>
            ${(dmRef.btlt_pole_weights || []).map((r) => `<tr><td>${esc(r.code)}</td><td class="num">${fmtN(r.dm38_kg)}</td><td class="num">${fmtN(r.prev_app_kg)}</td><td class="num">${fmtN(r.diff_kg)}</td><td>${rowTrace(r)}</td></tr>`).join('')}
          </tbody></table></div>
          <div class="qf-sec-title">2. VCTC / Bốc dỡ D1 (DGDZ36 · hàng 3–77: ${esc(dgdz.extracted_rows ?? dgdzRows.length)}/${esc(dgdz.expected_total_rows ?? 75)} dòng đã nạp, ${esc(dgdz.awaiting_rows ?? 0)} awaiting_extraction)</div>
          <div style="font-size:11.1px;color:#475569;margin:2px 0 6px;">
            Phân loại: Bốc dỡ D1 = <strong>${esc(dgdzCounts.boc_do_D1 ?? 0)}</strong> · VCTC mốc = <strong>${esc(dgdzCounts.vctc_moc ?? 0)}</strong> · Máy kéo/ô tô = <strong>${esc(dgdzCounts.may_keo_oto ?? 0)}</strong> · Bốc xếp D1.3 = <strong>${esc(dgdzCounts.boc_xep_D1_3 ?? 0)}</strong>.
            ${dgdz.double_count_check ? `<em>${esc(dgdz.double_count_check)}</em>` : ''}
          </div>
          <div class="table-scroll table-auto-h" style="max-height:30vh;"><table class="data-table" style="font-size:11.1px;"><thead><tr><th>Hàng</th><th>Mã</th><th>Nội dung</th><th>Nhóm</th><th>ĐVT</th><th class="num">NC (đ)</th><th class="num">MTC (đ)</th></tr></thead><tbody>
            ${dgdzRows.map((r) => `<tr><td>${esc(r.source_row)}</td><td><code>${esc(r.code)}</code></td><td>${esc(r.name)}</td><td>${esc(r.kind || '—')}</td><td>${esc(r.unit || '—')}</td><td class="num">${fmtN(r.nc_vnd ?? r.value_vnd)}</td><td class="num">${fmtN(r.mtc_vnd ?? 0)}</td></tr>`).join('')}
          </tbody></table></div>
          <div class="qf-sec-title">3. AB/AF (dg XDCB · TT38/2026: ${esc(xdcb17.extracted_count ?? xdcbList.length)}/${esc(xdcb17.expected_count ?? 17)} hàng · quy đổi tường minh /100 &amp; /1000)</div>
          <div class="table-scroll table-auto-h" style="max-height:32vh;"><table class="data-table" style="font-size:11.0px;"><thead><tr><th>Hàng</th><th>Mã</th><th>Nội dung</th><th>ĐVT gốc → quy đổi</th><th class="num">VL/NC/MTC gốc</th><th class="num">VL/NC/MTC sau QĐ</th><th>Ghi chú</th></tr></thead><tbody>
            ${xdcbList.map((r) => `<tr><td>${esc(r.source_row)}</td><td><code>${esc(r.code)}</code></td><td>${esc(r.name)}</td><td>${esc(r.orig_unit || r.unit)} → ${esc(r.unit)} (÷${esc(r.divisor ?? 1)})</td><td class="num">${fmtN(r.orig_vl)} / ${fmtN(r.orig_nc)} / ${fmtN(r.orig_mtc)}</td><td class="num">${fmtN(r.vl_per_unit)} / ${fmtN(r.nc_per_unit)} / ${fmtN(r.mtc_per_unit)}</td><td>${esc(r.compare_note || rowTrace(r))}</td></tr>`).join('')}
          </tbody></table></div>
          ${xdcb17.unit_note ? `<div style="font-size:11.1px;color:#475569;margin:4px 0 8px;">${esc(xdcb17.unit_note)}</div>` : ''}
          <div class="qf-sec-title">4. Thép QN/Pleiku, makem, Vật liệu HTXL, giavua, Nhiên liệu &amp; NCBQ (CHỈ reference_only)</div>
          <div class="table-scroll table-auto-h" style="max-height:30vh;"><table class="data-table" style="font-size:11.2px;"><thead><tr><th>Hạng mục</th><th class="num">Giá</th><th>ĐVT</th><th>Nguồn</th><th>Điểm chưa rõ / Ghi chú</th></tr></thead><tbody>
            ${steelRef.map((r) => `<tr><td>${esc(r.item)}</td><td class="num">${fmtN(r.value_vnd)}</td><td>${esc(r.unit || '—')}</td><td>${esc(r.source_sheet)}${r.source_row ? ' · hàng ' + esc(r.source_row) : ''}</td><td>${esc(r.unclear_points)}</td></tr>`).join('')}
            ${matHtxl.map((r) => `<tr><td>${esc(r.name)}</td><td class="num">${fmtN(r.value_vnd)}</td><td>${esc(r.unit || '—')}</td><td>${rowTrace(r)}</td><td>${esc(r.app_compare)}</td></tr>`).join('')}
            ${giavuaRows.map((r) => `<tr><td>giavua: ${esc(r.item)}</td><td class="num">${fmtN(r.value_vnd)}</td><td>${esc(r.unit || '—')}</td><td>${rowTrace(r)}</td><td>${esc(r.note)}</td></tr>`).join('')}
            ${(dmRef.fuel_prices_region2_before_vat || []).map((r) => `<tr><td>${esc(r.name)} (${esc(r.region)})</td><td class="num">${fmtN(r.price_before_vat)}</td><td>${esc(r.unit || '—')}</td><td>${rowTrace(r)}</td><td>${esc(r.app_compare)}</td></tr>`).join('')}
            ${(dmRef.labor_ncbq_crosscheck || []).map((r) => `<tr><td>${esc(r.item)}</td><td class="num">${fmtN(r.dm38_value)}</td><td>đ/công</td><td>${rowTrace(r)}</td><td>${esc(r.note)} (CV 4895 Nghĩa Lộ: ${fmtN(r.cv4895_nghia_lo)})</td></tr>`).join('')}
          </tbody></table></div>
          <div class="qf-sec-title">5. Phân loại đủ 30 sheet (cập nhật 15 sheet theo xác nhận Muse)</div>
          <div class="table-scroll table-auto-h" style="max-height:30vh;"><table class="data-table" style="font-size:11.2px;"><thead><tr><th>#</th><th>Sheet</th><th>Phân loại</th><th>Căn cứ / Năm</th><th>Trạng thái trích</th></tr></thead><tbody>
            ${sheets.map((s) => `<tr><td>${esc(s.index)}</td><td><strong>${esc(s.name)}</strong></td><td>${esc(tierLbl[s.classification || s.tier] || s.tier)}</td><td>${esc(s.legal_basis || s.source_doc || '—')}${s.year ? ' (' + esc(s.year) + ')' : ''}</td><td>${esc(s.extraction_status || s.status)}</td></tr>`).join('')}
          </tbody></table></div>
          <div class="qf-sec-title">6. Ánh xạ Ca máy (${machMap.length} mã) &amp; Lắp đặt TBA/ĐZ (${tbaMap.length} mã) — chờ tên máy ↔ mã M / 20 mã</div>
          <div class="table-scroll table-auto-h" style="max-height:28vh;"><table class="data-table" style="font-size:11.2px;"><thead><tr><th>Mã app</th><th>Nhóm / ĐVT</th><th>Sheet nguồn</th><th>Khớp</th><th>Áp dụng / Ghi chú</th></tr></thead><tbody>
            ${machMap.map((m) => `<tr><td><code>${esc(m.app_code)}</code></td><td>Ca máy (${esc(m.app_unit)})</td><td>${esc(m.source_sheet)}</td><td>${esc(m.match_level)}</td><td>${m.applied_to_app ? 'Có' : 'Chưa'} · ${esc(m.note || '')}</td></tr>`).join('')}
            ${tbaMap.map((t) => `<tr><td><code>${esc(t.app_code)}</code></td><td>${esc(t.section)} (${esc(t.app_unit)})</td><td>${esc(t.source_sheet)}</td><td>${esc(t.match_level)}</td><td>${t.applied_to_app ? 'Có' : 'Chưa'} · ${esc(t.note || '')}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
      </details>`;
  };
  let curFilter = 'all';
  const render = () => {
    const filtered = docs.filter((d) => {
      if (curFilter === 'all') return true;
      if (curFilter === 'old') return d.status === 'superseded' || d.status === 'expired';
      return d.status === curFilter;
    });
    if (!bodyEl) return;
    bodyEl.innerHTML = `
      <div class="qf-meta-strip">
        <div><span>Năm bảng lương</span><strong>${esc(ls.wage_year ?? 2026)}</strong></div>
        <div><span>Đã nạp đến năm</span><strong>${esc(ls.latest_loaded_year ?? 2026)}</strong></div>
        <div><span>Nguồn lương</span><strong>${esc(ls.wage_source_doc || 'CV 4895/SXD-KTVL')}</strong></div>
        <div><span>Gói định mức</span><strong>${esc(ls.active_norm_doc || 'TT38/2026/TT-BXD')}</strong></div>
      </div>

      ${alerts.length ? `
        <div class="qf-sec-title" style="margin-top:8px;">Cảnh báo pháp lý đang bật (${alerts.length})</div>
        <div class="qf-list" style="margin-bottom:10px;">
          ${alerts.map((al) => `
            <div class="qf-issue ${al.severity === 'error' ? 'qf-issue-err' : 'qf-issue-warn'}" data-lg-tab="${esc(al.tab || 'viewBudget')}" data-lg-sel="${esc(al.selector || '')}" role="button" tabindex="0">
              <div class="qf-issue-head">
                <span class="qf-badge ${al.severity === 'error' ? 'qf-badge-err' : 'qf-badge-warn'}">${al.severity === 'error' ? 'CHẶN XUẤT' : 'CẢNH BÁO'}</span>
                <strong>${esc(al.title)}</strong>
              </div>
              <div class="qf-issue-msg">${esc(al.message)}</div>
              <div class="qf-issue-meta">
                <span>Hiệu lực/mốc: ${esc(al.effective_from || '—')}</span>
                <span>Cần làm: <em>${esc(al.action || '')}</em></span>
              </div>
            </div>
          `).join('')}
        </div>
      ` : `<div class="qf-summary-note is-ok" style="margin:8px 0 10px;">Cấu hình hiện tại đang dùng căn cứ pháp lý hiện hành (${esc(ls.active_norm_doc || 'TT38/2026/TT-BXD')} &amp; ${esc(ls.wage_source_doc || 'CV 4895/SXD-KTVL')}) — không có cảnh báo văn bản hết hiệu lực hoặc năm vượt bảng lương.</div>`}

      <div class="qf-filter-bar" role="tablist">
        <button type="button" class="qf-chip ${curFilter === 'all' ? 'active' : ''}" data-lgf="all">Tất cả (${docs.length})</button>
        <button type="button" class="qf-chip ${curFilter === 'active' ? 'active' : ''}" data-lgf="active">Còn hiệu lực (${docs.filter((d) => d.status === 'active').length})</button>
        <button type="button" class="qf-chip ${curFilter === 'verify_needed' ? 'active' : ''}" data-lgf="verify_needed">Cần kiểm chứng (${docs.filter((d) => d.status === 'verify_needed').length})</button>
        <button type="button" class="qf-chip ${curFilter === 'old' ? 'active' : ''}" data-lgf="old">Hết HL / Thay thế (${docs.filter((d) => d.status === 'superseded' || d.status === 'expired').length})</button>
      </div>

      <div class="table-scroll table-auto-h" style="max-height:48vh;">
        <table class="data-table" style="font-size:11.6px;">
          <thead>
            <tr>
              <th>Số hiệu văn bản</th>
              <th>Ngày BH / HL</th>
              <th>Nội dung áp dụng</th>
              <th>Nơi xuất hiện</th>
              <th>Trạng thái</th>
              <th>Thay thế bởi / Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((d) => `
              <tr>
                <td style="white-space:nowrap;"><strong>${esc(d.doc_no)}</strong></td>
                <td style="font-size:11px;white-space:nowrap;">${esc(d.issued_date || '—')}<br/><small style="color:#64748b;">HL: ${esc(d.effective_date || '—')}</small></td>
                <td>${esc(d.title)}<br/><small style="color:#64748b;">${esc(d.scope || '')}</small></td>
                <td style="font-size:11px;color:#475569;">${esc(d.where_used || '')}</td>
                <td>${statusPill(d.status, d.status_label)}</td>
                <td style="font-size:11px;">${d.replaced_by ? `<strong style="color:#b91c1c;">→ ${esc(d.replaced_by)}</strong><br/>` : ''}${esc(d.note || '')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${dm38Html()}
    `;
    bodyEl.querySelectorAll('.qf-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        curFilter = btn.dataset.lgf || 'all';
        render();
      });
    });
    bodyEl.querySelectorAll('.qf-issue[data-lg-sel]').forEach((el) => {
      el.addEventListener('click', () => {
        closeBackdrop('legalModal');
        onJump?.({ tab: el.dataset.lgTab || 'viewBudget', selector: el.dataset.lgSel || '', scope: 'tab' });
      });
    });
  };
  render();

  const doClose = () => closeBackdrop('legalModal');
  if (btnClose) btnClose.onclick = doClose;
  if (btnDone) btnDone.onclick = doClose;
}

// ---------------------------------------------------------------------------
// MỤC 5 — Modal Xem trước Excel (21 sheet) & Word (TM1/TM2) trước khi tải
// ---------------------------------------------------------------------------
export function showPreviewModal(previewData, { onDownload } = {}) {
  openBackdrop('previewModal');
  const titleEl = document.getElementById('previewModalTitle');
  const bodyEl = document.getElementById('previewModalBody');
  const footNoteEl = document.getElementById('previewModalFootNote');
  const btnDl = document.getElementById('btnPreviewDownload');
  const btnClose = document.getElementById('btnClosePreviewModal');
  const btnCancel = document.getElementById('btnPreviewCancel');

  const sm = previewData?.summary || {};
  const warns = Array.isArray(previewData?.warnings) ? previewData.warnings : [];
  const isExcel = previewData?.kind === 'excel';

  if (titleEl) {
    titleEl.textContent = isExcel
      ? `Xem trước Excel (${previewData.sheet_count || 21} sheet) — ${previewData.filename || ''}`
      : `Xem trước Word — ${previewData.title || previewData.filename || ''}`;
  }
  if (footNoteEl) {
    const kb = Math.round((previewData?.file_size_bytes || 0) / 1024);
    footNoteEl.textContent = `Dữ liệu đọc trực tiếp từ file thật (${kb.toLocaleString('vi-VN')} KB) — cùng công thức/nguồn với bản tải xuống.`;
  }

  let activeTab = isExcel ? (previewData.sheets?.[0]?.name || '') : 'content';
  let showFormulas = false;
  let sheetSearch = '';
  const _normQ = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const metaHtml = `
    <div class="qf-meta-strip">
      <div><span>Công trình</span><strong>${esc(sm.project_name || sm.substation_name || '—')}</strong></div>
      <div><span>Địa điểm / Vùng</span><strong>${esc(sm.location_ward ? `${sm.location_ward} · ` : '')}${esc(sm.location_province)} (Vùng ${esc(sm.wage_region)}${sm.wage_col ? ` · ${esc(String(sm.wage_col).startsWith('[') ? sm.wage_col : '[' + sm.wage_col + ']')}` : ''}${sm.wage_coeff && sm.wage_coeff !== 1 ? `×${String(sm.wage_coeff).replace('.', ',')}` : ''})</strong></div>
      <div><span>Năm / Nguồn lương</span><strong>${esc(sm.wage_year)} · ${esc(sm.wage_source)}</strong></div>
      <div><span>Nhóm 1 (đ/công)</span><strong>${sm.n1_labor_rate ? fmtVnd(sm.n1_labor_rate) : '—'}</strong></div>
      <div><span>TMĐT sau VAT</span><strong style="color:#047857;">${fmtVnd(sm.tmdt_after_tax)}</strong></div>
    </div>
    ${warns.length ? `<div class="qf-summary-note is-warn" style="margin:6px 0;">Có <strong>${warns.length} cảnh báo không chặn</strong>: ${warns.map((w) => esc(w.message)).join(' | ')}</div>` : ''}
  `;

  const renderPreview = () => {
    if (!bodyEl) return;
    if (isExcel) {
      const sheets = previewData.sheets || [];
      const curSheet = sheets.find((s) => s.name === activeTab) || sheets[0];
      const isDetailSheet = !!(curSheet && curSheet.name === 'DM_HaoPhi_ChiTiet');
      const rawRows = (curSheet && curSheet.rows) || [];
      const rowNums = (curSheet && curSheet.row_nums) || [];
      const qRaw = sheetSearch.trim();
      const qNorm = _normQ(qRaw);
      const keepHeaderCount = isDetailSheet ? 5 : 1;
      const isExactCodeChip = isDetailSheet && /^T4\.410[2-6]$/.test(qRaw);
      const visibleIndices = [];
      for (let ri = 0; ri < rawRows.length; ri++) {
        if (!qNorm || ri < keepHeaderCount) {
          visibleIndices.push(ri);
        } else if (isExactCodeChip) {
          if (String(rawRows[ri][1] || '').trim() === qRaw) visibleIndices.push(ri);
        } else {
          const joined = rawRows[ri].join(' ');
          if (_normQ(joined).includes(qNorm)) visibleIndices.push(ri);
        }
      }
      const matchedDataRows = qNorm ? Math.max(0, visibleIndices.length - Math.min(keepHeaderCount, rawRows.length)) : null;
      bodyEl.innerHTML = `
        ${metaHtml}
        <div class="qf-sheet-tabs" role="tablist" aria-label="Danh sách ${sheets.length || 21} sheet Excel">
          ${sheets.map((s) => `<button type="button" class="qf-sheet-tab ${curSheet && s.name === curSheet.name ? 'active' : ''}" data-pvsheet="${esc(s.name)}">${esc(s.name)}${s.truncated ? '*' : ''}</button>`).join('')}
        </div>
        ${curSheet ? `
          <div class="qf-pv-info" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
            <span>
              Sheet <strong>${esc(curSheet.name)}</strong>: hiển thị <strong>${qNorm ? `${visibleIndices.length}/${curSheet.total_rows}` : `${curSheet.shown_rows}/${curSheet.total_rows}`}</strong> dòng, <strong>${curSheet.shown_cols}/${curSheet.total_cols}</strong> cột${qNorm ? ` (khớp <strong>${matchedDataRows}</strong> dòng dữ liệu)` : ''}.
              ${curSheet.truncated ? `<span style="color:#b45309;"> (Rút gọn hiển thị — tải file .xlsx để xem đầy đủ 100%)</span>` : ''}
            </span>
            <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-size:11.4px;color:#0f172a;">
              <input type="checkbox" id="chkPvShowFormulas" ${showFormulas ? 'checked' : ''} />
              Hiện công thức gốc (<code>fx</code>)
            </label>
          </div>
          <div class="qf-pv-search-bar">
            <input type="text" id="inpPvSheetSearch" class="qf-pv-search-inp" value="${esc(sheetSearch)}" placeholder="Lọc nhanh theo mã ĐM / tên vật tư / NC (vd: T4.4102, Giẻ lau, NCXD-N04)..." aria-label="Lọc nhanh trong sheet xem trước" />
            ${qRaw ? `<button type="button" class="qf-chip" id="btnPvClearSearch">Xóa lọc</button>` : ''}
            ${isDetailSheet ? `
              <div class="qf-pv-quick-chips" aria-label="Nhảy nhanh tới mã DMTBA36">
                ${['T4.4102', 'T4.4103', 'T4.4104', 'T4.4105', 'T4.4106'].map((cd) => `<button type="button" class="qf-chip ${qRaw === cd ? 'active' : ''}" data-pvjump="${cd}">${cd}</button>`).join('')}
              </div>
            ` : ''}
          </div>
          <div style="font-size:10.9px;color:#475569;margin:2px 0 6px;display:flex;gap:12px;flex-wrap:wrap;">
            <span><span style="display:inline-block;width:10px;height:10px;background:#FFF9C4;border:1px solid #d4a017;margin-right:4px;vertical-align:middle;"></span>Ô nhập gốc (#FFF9C4, mở khóa)</span>
            <span><span style="color:#006400;font-weight:700;margin-right:3px;">fx</span>Công thức liên kết chéo</span>
            <span><span style="color:#334155;font-weight:700;margin-right:3px;">=</span>Công thức cùng sheet</span>
          </div>
          <div class="table-scroll table-auto-h" style="max-height:50vh;">
            <table class="data-table qf-pv-table">
              <tbody>
                ${visibleIndices.map((ri) => {
                  const row = rawRows[ri];
                  const fRow = (curSheet.formulas && curSheet.formulas[ri]) || [];
                  const kRow = (curSheet.kinds && curSheet.kinds[ri]) || [];
                  const excelR = rowNums[ri] || (ri + 1);
                  const isHeadRow = isDetailSheet ? (ri === 4) : (ri === 0);
                  return `
                    <tr class="${isHeadRow ? 'qf-pv-head' : ''}" data-excel-row="${excelR}">
                      <td class="qf-pv-rnum">${excelR}</td>
                      ${row.map((cell, ci) => {
                        const fTxt = fRow[ci] || '';
                        const k = kRow[ci] || '';
                        const style = k === 'input'
                          ? 'background:#FFF9C4;color:#0000FF;font-weight:600;'
                          : (k === 'link' ? 'color:#006400;' : '');
                        const titleAttr = fTxt ? ` title="${esc(fTxt)}"` : '';
                        const disp = (showFormulas && fTxt) ? fTxt : cell;
                        const badge = (!showFormulas && fTxt && k === 'link') ? ' <sup style="color:#006400;font-size:8.5px;">fx</sup>' : '';
                        return `<td${style ? ` style="${style}"` : ''}${titleAttr}>${esc(disp)}${badge}</td>`;
                      }).join('')}
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : '<div class="qf-empty">Không có dữ liệu sheet.</div>'}
      `;
      const chkF = bodyEl.querySelector('#chkPvShowFormulas');
      if (chkF) {
        chkF.addEventListener('change', () => {
          showFormulas = !!chkF.checked;
          renderPreview();
        });
      }
      const inpS = bodyEl.querySelector('#inpPvSheetSearch');
      if (inpS) {
        inpS.addEventListener('input', () => {
          sheetSearch = inpS.value || '';
          const pos = inpS.selectionStart;
          renderPreview();
          const inp2 = bodyEl.querySelector('#inpPvSheetSearch');
          if (inp2) {
            inp2.focus();
            try { inp2.setSelectionRange(pos, pos); } catch (_) {}
          }
        });
      }
      const btnClr = bodyEl.querySelector('#btnPvClearSearch');
      if (btnClr) {
        btnClr.addEventListener('click', () => {
          sheetSearch = '';
          renderPreview();
        });
      }
      bodyEl.querySelectorAll('[data-pvjump]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetCode = btn.dataset.pvjump || '';
          sheetSearch = (sheetSearch.trim() === targetCode) ? '' : targetCode;
          renderPreview();
        });
      });
      bodyEl.querySelectorAll('.qf-sheet-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTab = btn.dataset.pvsheet || '';
          sheetSearch = '';
          renderPreview();
        });
      });
    } else {
      const paras = previewData.paragraphs || [];
      const tables = previewData.tables || [];
      bodyEl.innerHTML = `
        ${metaHtml}
        <div class="qf-sheet-tabs" role="tablist">
          <button type="button" class="qf-sheet-tab ${activeTab === 'content' ? 'active' : ''}" data-pvdoc="content">Nội dung văn bản (${previewData.shown_paragraphs}/${previewData.total_paragraphs})</button>
          <button type="button" class="qf-sheet-tab ${activeTab === 'tables' ? 'active' : ''}" data-pvdoc="tables">Bảng số liệu (${previewData.shown_tables}/${previewData.total_tables})</button>
        </div>
        ${previewData.paragraphs_truncated || previewData.tables_truncated
          ? `<div class="qf-pv-info" style="color:#b45309;">Rút gọn hiển thị (ảnh minh họa/số đoạn lớn chỉ có đầy đủ trong file .docx tải xuống).</div>`
          : ''}
        ${activeTab === 'content'
          ? `<div class="qf-doc-preview">${paras.map((p) => (p.is_heading ? `<h4>${esc(p.text)}</h4>` : `<p>${esc(p.text)}</p>`)).join('')}</div>`
          : `<div class="qf-doc-tables">
              ${tables.map((t) => `
                <div class="qf-pv-info"><strong>Bảng ${t.index}</strong> (${t.shown_rows}/${t.total_rows} dòng${t.truncated ? ' — rút gọn' : ''})</div>
                <div class="table-scroll table-auto-h" style="max-height:36vh;margin-bottom:10px;">
                  <table class="data-table qf-pv-table">
                    <tbody>
                      ${t.rows.map((r, ri) => `<tr class="${ri === 0 ? 'qf-pv-head' : ''}">${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}
                    </tbody>
                  </table>
                </div>
              `).join('') || '<div class="qf-empty">Không có bảng trong tài liệu này.</div>'}
            </div>`}
      `;
      bodyEl.querySelectorAll('.qf-sheet-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTab = btn.dataset.pvdoc || 'content';
          renderPreview();
        });
      });
    }
  };
  renderPreview();

  if (btnDl) {
    btnDl.onclick = () => {
      closeBackdrop('previewModal');
      onDownload?.();
    };
  }
  const doClose = () => closeBackdrop('previewModal');
  if (btnClose) btnClose.onclick = doClose;
  if (btnCancel) btnCancel.onclick = doClose;
}

// ---------------------------------------------------------------------------
// BỔ SUNG — Modal Kiểm tra & Xác nhận Nạp bảng lương Excel (.xlsx)
// ---------------------------------------------------------------------------
export function showWageExcelImportModal(res, { onApply } = {}) {
  openBackdrop('wageImportModal');
  const titleEl = document.getElementById('wageImportModalTitle');
  const bodyEl = document.getElementById('wageImportModalBody');
  const btnApply = document.getElementById('btnApplyWageExcel');
  const btnClose = document.getElementById('btnCloseWageImportModal');
  const btnCancel = document.getElementById('btnCancelWageImport');

  const ok = Boolean(res?.ok);
  const errs = Array.isArray(res?.blocking_errors) ? res.blocking_errors : [];
  const warns = Array.isArray(res?.warnings) ? res.warnings : [];
  const sm = res?.summary || {};

  if (titleEl) {
    titleEl.textContent = ok
      ? `Xác nhận nạp bảng lương Excel năm ${sm.year} (${sm.short_doc || sm.doc_no})`
      : `Từ chối nạp bảng lương Excel — ${errs.length} lỗi cần sửa`;
  }

  if (bodyEl) {
    if (!ok) {
      bodyEl.innerHTML = `
        <div class="qf-summary-note is-err">
          <strong>KHÔNG nạp nửa vời:</strong> đã giữ nguyên bảng lương đang dùng. Vui lòng sửa đủ <strong>${errs.length} lỗi</strong> bên dưới rồi nạp lại file <code>.xlsx</code>.
        </div>
        <div class="table-scroll table-auto-h" style="max-height:52vh;margin-top:8px;">
          <table class="data-table" style="font-size:11.6px;">
            <thead>
              <tr><th>Sheet</th><th>Dòng</th><th>Cột / Ô</th><th>Giá trị</th><th>Nội dung lỗi</th><th>Cách sửa</th></tr>
            </thead>
            <tbody>
              ${errs.map((e) => `
                <tr>
                  <td><code>${esc(e.sheet)}</code></td>
                  <td class="num">${esc(e.row)}</td>
                  <td><strong>${esc(e.col)}</strong> (${esc(e.cell)})</td>
                  <td><code style="color:#b91c1c;">${esc(e.value)}</code></td>
                  <td>${esc(e.message)}</td>
                  <td style="color:#475569;">${esc(e.how_to_fix)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else {
      bodyEl.innerHTML = `
        <div class="qf-meta-strip">
          <div><span>Tỉnh / TP</span><strong>${esc(sm.province_name || 'Quảng Ngãi')}</strong></div>
          <div><span>Năm áp dụng</span><strong>${esc(sm.year)}</strong></div>
          <div><span>Văn bản nguồn</span><strong>${esc(sm.doc_no)} (${esc(sm.effective_date)})</strong></div>
          <div><span>Quy mô</span><strong>${esc(sm.group_count)} nhóm · ${esc(sm.ward_count)} xã/phường</strong></div>
          <div><span>Nhóm 1 [4]/[6]</span><strong>${fmtVnd(sm.n1_col4)} / ${fmtVnd(sm.n1_col6)}</strong></div>
        </div>
        ${warns.length ? `
          <div class="qf-summary-note is-warn" style="margin-top:8px;">
            <strong>Cảnh báo cần xác nhận (${warns.length} dòng):</strong> phát hiện địa bàn/mã mới — hệ thống KHÔNG âm thầm bỏ dòng. Kiểm tra trước khi bấm áp dụng:
            <ul style="margin:6px 0 0 18px;font-size:11.5px;">
              ${warns.slice(0, 12).map((w) => `<li><code>${esc(w.sheet)}!${esc(w.cell)}</code>: ${esc(w.message)}</li>`).join('')}
              ${warns.length > 12 ? `<li>... và ${warns.length - 12} cảnh báo khác.</li>` : ''}
            </ul>
          </div>
          <label class="check-row" style="margin-top:8px;font-size:12px;">
            <input type="checkbox" id="chkConfirmWageWarns" /> Tôi đã kiểm tra các cảnh báo trên và xác nhận áp dụng bảng lương năm ${esc(sm.year)}.
          </label>
        ` : `<div class="qf-summary-note is-ok" style="margin-top:8px;">File Excel hợp lệ 100%, không có lỗi ô dữ liệu. Bấm <strong>Áp dụng bảng lương</strong> để cập nhật ngay năm, nguồn, đơn giá và TMĐT.</div>`}
        <div class="qf-rules-box" style="margin-top:8px;">
          <strong>Lưu trữ:</strong> Bảng lương nạp từ Excel được lưu cục bộ trong trình duyệt hiện tại (<code>localStorage</code>) để giữ khi tải lại trang trên máy này; <strong>KHÔNG gửi lên tài khoản/server</strong>. Đổi máy hoặc xóa dữ liệu trình duyệt cần nạp lại.
        </div>
      `;
    }
  }

  if (btnApply) {
    if (ok) {
      btnApply.style.display = 'inline-flex';
      const chk = document.getElementById('chkConfirmWageWarns');
      btnApply.disabled = Boolean(warns.length && chk && !chk.checked);
      if (chk) {
        chk.onchange = () => { btnApply.disabled = !chk.checked; };
      }
      btnApply.onclick = () => {
        closeBackdrop('wageImportModal');
        onApply?.(res.pack, res.summary);
      };
    } else {
      btnApply.style.display = 'none';
    }
  }
  const doClose = () => closeBackdrop('wageImportModal');
  if (btnClose) btnClose.onclick = doClose;
  if (btnCancel) btnCancel.onclick = doClose;
}
