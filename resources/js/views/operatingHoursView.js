import { isAbortError, washnoteApi } from '../api/client.js';
import { createViewMotion, scrollToElement } from '../motion/motionSystem.js';
import { APP_VIEWS, isOwner, navigateBack, showToast } from '../state/store.js';
import {
    badgeOperasional,
    escapeHtml,
    formatDateFullIndo,
    formatDateIndo,
    formatDateOnly,
    formatTimeHm,
    renderEmptyState,
    renderErrorAlert,
    renderLoadingState,
    renderPageHeader,
} from '../utils/formatters.js';

const DAYS = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'];

export function mountOperatingHoursView(container) {
    const motion = createViewMotion(container);
    const abortController = new AbortController();
    let isDisposed = false;
    let isLoading = true;
    let isSubmitting = false;
    let errorObj = null;
    let statusData = null;
    let weeklyList = [];
    let configComplete = false;
    let configWarning = null;
    let exceptionsList = [];
    let editingWeeklyId = null;
    let editingExceptionId = null;

    async function loadAll() {
        isLoading = true;
        errorObj = null;
        render();

        let wasAborted = false;
        try {
            const [hoursRes, statusRes, excRes] = await Promise.all([
                washnoteApi.getOperatingHours({ signal: abortController.signal }),
                washnoteApi.getOperatingStatus({ signal: abortController.signal }),
                washnoteApi.getOperatingExceptions({}, { signal: abortController.signal }),
            ]);

            if (isDisposed) {
                return;
            }

            weeklyList = hoursRes?.data || [];
            configComplete = Boolean(hoursRes?.konfigurasi_lengkap);
            configWarning = hoursRes?.peringatan_konfigurasi || null;
            statusData = statusRes?.data || null;
            exceptionsList = excRes?.data || [];
        } catch (err) {
            if (isDisposed || isAbortError(err)) {
                wasAborted = true;
                return;
            }
            errorObj = err;
        } finally {
            isLoading = false;
            if (!isDisposed && !wasAborted) {
                render();
                motion.runIntro();
            }
        }
    }

    function render() {
        if (isDisposed) {
            return;
        }
        const ownerMode = isOwner();
        const configuredDays = new Set(weeklyList.map((item) => item.hari));
        const unconfiguredDays = DAYS.filter((day) => !configuredDays.has(day));
        const editingWeekly = editingWeeklyId ? weeklyList.find((w) => Number(w.id_jam_operasional) === Number(editingWeeklyId)) : null;
        const editingException = editingExceptionId ? exceptionsList.find((e) => Number(e.id_pengecualian) === Number(editingExceptionId)) : null;

        container.innerHTML = `
            <div class="space-y-5">
                ${renderPageHeader({
                    backBtnId: 'hours-back-btn',
                    title: 'Jam Operasional',
                    subtitle: 'Tutup maksimal pukul 21.00',
                })}

                ${errorObj && weeklyList.length > 0 ? renderErrorAlert(errorObj) : ''}

                ${statusData ? `
                    <div class="wn-card p-4">
                        <div class="flex flex-wrap items-center gap-2.5">
                            <span class="text-xs font-semibold text-ink-muted">${escapeHtml(formatDateFullIndo(statusData.tanggal))} • ${escapeHtml(formatTimeHm(statusData.waktu_wib))} WIB</span>
                            ${badgeOperasional(statusData.status_jam_operasional)}
                        </div>
                        ${configWarning ? `<p class="mt-2 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">${escapeHtml(configWarning)}</p>` : ''}
                    </div>
                ` : ''}

                ${isLoading ? renderLoadingState('Memuat jadwal operasional...', { variant: 'list', rows: 4 }) : errorObj && weeklyList.length === 0 && exceptionsList.length === 0 ? `
                    ${renderEmptyState({
                        kind: 'error',
                        title: 'Gagal memuat jadwal operasional',
                        message: errorObj.message || 'Terjadi kendala saat mengambil data.',
                        actionsHtml: '<button id="hours-retry-btn" type="button" class="wn-btn-secondary">Coba Lagi</button>',
                    })}
                ` : `
                    <div class="grid gap-6 lg:grid-cols-2">
                        <div data-motion-card class="wn-card min-w-0 space-y-4 p-4 sm:p-6">
                            <div class="flex items-center justify-between">
                                <h2 class="text-base font-bold text-ink">Jadwal Mingguan</h2>
                                <span class="text-xs font-semibold tabular-nums ${configComplete ? 'text-success' : 'text-warning'}">${weeklyList.length}/7 hari</span>
                            </div>

                            ${weeklyList.length === 0 ? renderEmptyState({
                                kind: 'empty',
                                title: 'Belum ada jadwal mingguan',
                                message: ownerMode ? 'Lengkapi jadwal 7 hari agar status buka akurat.' : 'Jadwal operasional belum diatur oleh Owner.',
                            }) : `
                                <div class="divide-y divide-border-subtle rounded-lg border border-border-subtle">
                                    ${weeklyList.map((row) => `
                                        <div class="flex flex-col gap-2 px-3.5 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                                            <div>
                                                <span class="font-semibold capitalize text-ink">${escapeHtml(row.hari)}</span>
                                                <span class="ml-2 text-xs tabular-nums ${row.status_buka ? 'font-medium text-success' : 'text-ink-muted'}">
                                                    ${row.status_buka ? `${escapeHtml(formatTimeHm(row.jam_buka))} – ${escapeHtml(formatTimeHm(row.jam_tutup))} WIB` : 'Tutup'}
                                                </span>
                                            </div>
                                            ${ownerMode ? `
                                                <div class="flex flex-wrap gap-2">
                                                    <button type="button" data-edit-weekly="${row.id_jam_operasional}" class="wn-link inline-flex min-h-[40px] sm:min-h-[32px] items-center rounded-md px-2 text-xs hover:bg-accent-soft">Ubah</button>
                                                    <button type="button" data-del-weekly="${row.id_jam_operasional}" ${isSubmitting ? 'disabled' : ''} class="inline-flex min-h-[40px] sm:min-h-[32px] items-center rounded-md px-2 text-xs font-semibold text-danger hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-55">Hapus</button>
                                                </div>
                                            ` : ''}
                                        </div>
                                    `).join('')}
                                </div>
                            `}

                            ${ownerMode ? `
                                <form id="weekly-form" class="space-y-3 border-t border-border-subtle pt-4">
                                    <div class="flex items-center justify-between gap-2">
                                        <h3 class="text-xs font-bold uppercase tracking-wide text-ink">${editingWeekly ? `Ubah Jadwal (${escapeHtml(editingWeekly.hari)})` : 'Tambah Jadwal Hari'}</h3>
                                        ${editingWeekly ? `<button type="button" id="cancel-edit-weekly" class="text-xs font-medium text-ink-muted hover:text-ink">Batal Edit</button>` : ''}
                                    </div>
                                    ${!editingWeekly ? `
                                        <div>
                                            <label for="weekly-hari" class="wn-label">Hari</label>
                                            <select id="weekly-hari" required class="wn-select capitalize">
                                                ${unconfiguredDays.length > 0 ? unconfiguredDays.map((d) => `<option value="${d}">${escapeHtml(d)}</option>`).join('') : '<option value="" disabled selected>Semua hari sudah diatur</option>'}
                                            </select>
                                        </div>
                                    ` : ''}
                                    <label for="weekly-open" class="flex min-h-[40px] sm:min-h-[32px] items-center gap-2 text-sm text-ink">
                                        <input id="weekly-open" type="checkbox" ${(editingWeekly ? editingWeekly.status_buka : true) ? 'checked' : ''} class="wn-checkbox" />
                                        <span>Buka pada hari ini</span>
                                    </label>
                                    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div>
                                            <label for="weekly-start" class="wn-label">Jam Buka</label>
                                            <input id="weekly-start" type="time" value="${escapeHtml(editingWeekly?.jam_buka ? String(editingWeekly.jam_buka).slice(0, 5) : '08:00')}" class="wn-input" />
                                        </div>
                                        <div>
                                            <label for="weekly-end" class="wn-label">Jam Tutup (Maks. 21.00)</label>
                                            <input id="weekly-end" type="time" max="21:00" value="${escapeHtml(editingWeekly?.jam_tutup ? String(editingWeekly.jam_tutup).slice(0, 5) : '20:00')}" class="wn-input" />
                                        </div>
                                    </div>
                                    <button type="submit" ${isSubmitting || (!editingWeekly && unconfiguredDays.length === 0) ? 'disabled' : ''} class="wn-btn-primary w-full text-xs sm:w-auto">
                                        ${editingWeekly ? 'Simpan Jadwal' : 'Tambah Jadwal'}
                                    </button>
                                </form>
                            ` : ''}
                        </div>

                        <div data-motion-card class="wn-card min-w-0 space-y-4 p-4 sm:p-6">
                            <h2 class="text-base font-bold text-ink">Pengecualian Tanggal</h2>

                            ${exceptionsList.length === 0 ? renderEmptyState({
                                kind: 'empty',
                                title: 'Belum ada pengecualian tanggal',
                            }) : `
                                <div class="divide-y divide-border-subtle rounded-xl border border-border-subtle">
                                    ${exceptionsList.map((exc) => `
                                        <div class="flex flex-col gap-2 px-3.5 py-2.5 text-sm sm:flex-row sm:items-start sm:justify-between">
                                            <div class="min-w-0">
                                                <div class="flex flex-wrap items-center gap-2 font-semibold text-ink">
                                                    <span>${escapeHtml(formatDateIndo(exc.tanggal))}</span>
                                                    <span class="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${exc.jenis_pengecualian === 'libur' ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-amber-200 bg-amber-50 text-amber-800'}">
                                                        ${escapeHtml(exc.jenis_pengecualian === 'libur' ? 'Libur' : 'Jam Khusus')}
                                                    </span>
                                                </div>
                                                <p class="mt-0.5 text-xs text-ink-muted">
                                                    ${exc.jenis_pengecualian === 'jam_khusus' ? `${escapeHtml(formatTimeHm(exc.jam_buka))}–${escapeHtml(formatTimeHm(exc.jam_tutup))} WIB • ` : ''}${escapeHtml(exc.keterangan)}
                                                </p>
                                            </div>
                                            ${ownerMode ? `
                                                <div class="flex flex-wrap gap-2 shrink-0">
                                                    <button type="button" data-edit-exc="${exc.id_pengecualian}" class="wn-link inline-flex min-h-[40px] sm:min-h-[32px] items-center rounded-md px-2 text-xs hover:bg-accent-soft">Ubah</button>
                                                    <button type="button" data-del-exc="${exc.id_pengecualian}" ${isSubmitting ? 'disabled' : ''} class="inline-flex min-h-[40px] sm:min-h-[32px] items-center rounded-md px-2 text-xs font-semibold text-danger hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-55">Hapus</button>
                                                </div>
                                            ` : ''}
                                        </div>
                                    `).join('')}
                                </div>
                            `}

                            ${ownerMode ? `
                                <form id="exc-form" class="space-y-3 border-t border-border-subtle pt-4">
                                    <div class="flex items-center justify-between gap-2">
                                        <h3 class="text-xs font-bold uppercase tracking-wide text-ink">${editingException ? `Ubah Pengecualian (${escapeHtml(formatDateIndo(editingException.tanggal))})` : 'Tambah Pengecualian'}</h3>
                                        ${editingException ? `<button type="button" id="cancel-edit-exc" class="text-xs font-medium text-ink-muted hover:text-ink">Batal Edit</button>` : ''}
                                    </div>
                                    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                                        <div>
                                            <label for="exc-date" class="wn-label">Tanggal</label>
                                            <input id="exc-date" type="date" required value="${escapeHtml(editingException ? formatDateOnly(editingException.tanggal) : '')}" class="wn-input" />
                                        </div>
                                        <div>
                                            <label for="exc-type" class="wn-label">Jenis</label>
                                            <select id="exc-type" class="wn-select">
                                                <option value="libur" ${editingException?.jenis_pengecualian !== 'jam_khusus' ? 'selected' : ''}>Hari Libur (Tutup)</option>
                                                <option value="jam_khusus" ${editingException?.jenis_pengecualian === 'jam_khusus' ? 'selected' : ''}>Jam Khusus</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                                        <div>
                                            <label for="exc-start" class="wn-label">Jam Buka (Jam Khusus)</label>
                                            <input id="exc-start" type="time" value="${escapeHtml(editingException?.jam_buka ? String(editingException.jam_buka).slice(0, 5) : '09:00')}" class="wn-input" />
                                        </div>
                                        <div>
                                            <label for="exc-end" class="wn-label">Jam Tutup (Maks. 21.00)</label>
                                            <input id="exc-end" type="time" max="21:00" value="${escapeHtml(editingException?.jam_tutup ? String(editingException.jam_tutup).slice(0, 5) : '17:00')}" class="wn-input" />
                                        </div>
                                    </div>
                                    <div>
                                        <label for="exc-note" class="wn-label">Keterangan</label>
                                        <input id="exc-note" type="text" required minlength="3" value="${escapeHtml(editingException?.keterangan || '')}" placeholder="Contoh: Hari Raya / Perawatan Peralatan" class="wn-input" />
                                    </div>
                                    <button type="submit" ${isSubmitting ? 'disabled' : ''} class="wn-btn-primary w-full text-xs sm:w-auto">
                                        ${editingException ? 'Simpan Pengecualian' : 'Tambah Pengecualian'}
                                    </button>
                                </form>
                            ` : ''}
                        </div>
                    </div>
                `}
            </div>
        `;

        bindEvents();
        if (!isLoading) {
            motion.refresh();
        }
    }

    function bindEvents() {
        container.querySelector('#hours-back-btn')?.addEventListener('click', () => {
            navigateBack(isOwner() ? APP_VIEWS.PROFILE : APP_VIEWS.DASHBOARD);
        });
        container.querySelector('#hours-retry-btn')?.addEventListener('click', loadAll);
        container.querySelector('#cancel-edit-weekly')?.addEventListener('click', () => {
            editingWeeklyId = null;
            render();
        });
        container.querySelector('#cancel-edit-exc')?.addEventListener('click', () => {
            editingExceptionId = null;
            render();
        });

        container.querySelectorAll('[data-edit-weekly]').forEach((btn) => {
            btn.addEventListener('click', () => {
                editingWeeklyId = Number(btn.getAttribute('data-edit-weekly'));
                render();
                scrollToElement('#weekly-form');
            });
        });

        container.querySelectorAll('[data-del-weekly]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                if (isDisposed || isSubmitting) {
                    return;
                }
                isSubmitting = true;
                errorObj = null;
                render();

                try {
                    await washnoteApi.deleteOperatingHour(Number(btn.getAttribute('data-del-weekly')), { signal: abortController.signal });
                    if (isDisposed) {
                        return;
                    }
                    isSubmitting = false;
                    showToast('Jadwal mingguan dihapus.', 'success');
                    editingWeeklyId = null;
                    await loadAll();
                } catch (err) {
                    if (isDisposed || isAbortError(err)) {
                        return;
                    }
                    isSubmitting = false;
                    errorObj = err;
                    render();
                }
            });
        });

        container.querySelector('#weekly-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (isDisposed || isSubmitting) {
                return;
            }
            const isOpen = Boolean(container.querySelector('#weekly-open')?.checked);
            const jamBuka = container.querySelector('#weekly-start')?.value || null;
            const jamTutup = container.querySelector('#weekly-end')?.value || null;
            const hari = !editingWeeklyId ? container.querySelector('#weekly-hari')?.value : null;

            isSubmitting = true;
            errorObj = null;
            render();

            try {
                if (editingWeeklyId) {
                    await washnoteApi.updateOperatingHour(editingWeeklyId, {
                        status_buka: isOpen,
                        jam_buka: isOpen ? jamBuka : null,
                        jam_tutup: isOpen ? jamTutup : null,
                    }, { signal: abortController.signal });
                    if (isDisposed) {
                        return;
                    }
                    showToast('Jadwal operasional diperbarui.', 'success');
                    editingWeeklyId = null;
                } else {
                    await washnoteApi.createOperatingHour({
                        hari,
                        status_buka: isOpen,
                        jam_buka: isOpen ? jamBuka : null,
                        jam_tutup: isOpen ? jamTutup : null,
                    }, { signal: abortController.signal });
                    if (isDisposed) {
                        return;
                    }
                    showToast('Jadwal operasional ditambahkan.', 'success');
                }
                isSubmitting = false;
                await loadAll();
            } catch (err) {
                if (isDisposed || isAbortError(err)) {
                    return;
                }
                errorObj = err;
                isSubmitting = false;
                render();
            }
        });

        container.querySelectorAll('[data-edit-exc]').forEach((btn) => {
            btn.addEventListener('click', () => {
                editingExceptionId = Number(btn.getAttribute('data-edit-exc'));
                render();
                scrollToElement('#exc-form');
            });
        });

        container.querySelectorAll('[data-del-exc]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                if (isDisposed || isSubmitting) {
                    return;
                }
                isSubmitting = true;
                errorObj = null;
                render();

                try {
                    await washnoteApi.deleteOperatingException(Number(btn.getAttribute('data-del-exc')), { signal: abortController.signal });
                    if (isDisposed) {
                        return;
                    }
                    isSubmitting = false;
                    showToast('Pengecualian jam operasional dihapus.', 'success');
                    editingExceptionId = null;
                    await loadAll();
                } catch (err) {
                    if (isDisposed || isAbortError(err)) {
                        return;
                    }
                    isSubmitting = false;
                    errorObj = err;
                    render();
                }
            });
        });

        container.querySelector('#exc-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (isDisposed || isSubmitting) {
                return;
            }
            const tanggal = container.querySelector('#exc-date')?.value;
            const jenis = container.querySelector('#exc-type')?.value;
            const jamBuka = container.querySelector('#exc-start')?.value || null;
            const jamTutup = container.querySelector('#exc-end')?.value || null;
            const keterangan = container.querySelector('#exc-note')?.value?.trim() || '';

            const payload = {
                tanggal,
                jenis_pengecualian: jenis,
                jam_buka: jenis === 'jam_khusus' ? jamBuka : null,
                jam_tutup: jenis === 'jam_khusus' ? jamTutup : null,
                keterangan,
            };

            isSubmitting = true;
            errorObj = null;
            render();

            try {
                if (editingExceptionId) {
                    await washnoteApi.updateOperatingException(editingExceptionId, payload, { signal: abortController.signal });
                    if (isDisposed) {
                        return;
                    }
                    showToast('Pengecualian diperbarui.', 'success');
                    editingExceptionId = null;
                } else {
                    await washnoteApi.createOperatingException(payload, { signal: abortController.signal });
                    if (isDisposed) {
                        return;
                    }
                    showToast('Pengecualian ditambahkan.', 'success');
                }
                isSubmitting = false;
                await loadAll();
            } catch (err) {
                if (isDisposed || isAbortError(err)) {
                    return;
                }
                errorObj = err;
                isSubmitting = false;
                render();
            }
        });
    }

    loadAll();

    return () => {
        isDisposed = true;
        abortController.abort();
    };
}
