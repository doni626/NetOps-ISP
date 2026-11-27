// --- SEED INITIAL DEMO DATA FOR ISP OPERATIONAL APP ---
        const initialSeedData = [
            {
                id: "WO-2026-001",
                custName: "Ahmad Subagja",
                custIdentity: "3172021508890002",
                custPhone: "081298765432",
                custPackage: "Stream Fiber 50 Mbps - Rp 350.000/bln",
                custAddress: "Jl. Dahlia No. 12, RT 04/RW 03, Jakarta Barat",
                custCoords: "-6.175112, 106.827222",
                custReqDate: "2026-09-19",
                status: "COMPLETED", // PENDING, SCHEDULED, IN_PROGRESS, COMPLETED
                salesName: "Rina Sales",
                createdDate: "18 Sep 2026",
                techTeam: "Tim A (Budi & Andi)",
                schDateTime: "2026-09-18 14:00",
                modemSN: "ZTEG-C9081F22",
                modemMac: "BC:3F:88:12:90:A2",
                schNotes: "Tolong koordinasi sebelum datang",
                // Tech report docs
                report: {
                    progressImg: "https://placehold.co/400x300/e2e8f0/475569?text=Foto+Kabel+Dropcore",
                    frontImg: "https://placehold.co/400x300/e2e8f0/475569?text=Modem+Depan+LED+ON",
                    backImg: "https://placehold.co/400x300/e2e8f0/475569?text=Modem+Belakang+Label+SN",
                    speedDownload: "49.2",
                    speedUpload: "48.8",
                    speedPing: "4",
                    signatureImg: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='80'><path d='M10 50 Q 50 10 90 50 T 180 40' stroke='black' stroke-width='3' fill='none'/></svg>"
                }
            },
            {
                id: "WO-2026-002",
                custName: "Budi Santoso",
                custIdentity: "3171012304900001",
                custPhone: "081311223344",
                custPackage: "Gamer Ultra 100 Mbps - Rp 550.000/bln",
                custAddress: "Komplek Permai Blok B2 No. 8, Kembangan",
                custCoords: "-6.189001, 106.754112",
                custReqDate: "2026-09-20",
                status: "IN_PROGRESS",
                salesName: "Doni Sales",
                createdDate: "18 Sep 2026",
                techTeam: "Tim B (Dedi & Rian)",
                schDateTime: "2026-09-19 10:00",
                modemSN: "HWTC-8871A09F",
                modemMac: "00:E0:4C:68:00:11",
                schNotes: "Kabel minta dipasang rapi lewat plafon"
            },
            {
                id: "WO-2026-003",
                custName: "Citra Lestari",
                custIdentity: "3275094102930005",
                custPhone: "085711229988",
                custPackage: "Home Fiber 30 Mbps - Rp 250.000/bln",
                custAddress: "Jl. Kebon Sirih No. 88, Kebayoran",
                custCoords: "-6.221000, 106.801200",
                custReqDate: "2026-09-21",
                status: "PENDING",
                salesName: "Rina Sales",
                createdDate: "18 Sep 2026"
            }
        ];

        // --- SUPABASE CONFIG & GLOBAL STATE ---
        const SUPABASE_URL = 'https://hnvysgcilwnzyuqlifcb.supabase.co';
        const SUPABASE_KEY = 'sb_publishable_i-1WU7URrM-9IoQ_rQKVOQ_-A8-4BKv';
        let supabaseClient = null;
        let currentSession = null;
        let appData = [];
        let activeRole = 'SALES';
        let editingSalesWoId = null;
        let userProfile = null;
        let signaturePadInstance = null;
        const INVENTORY_RECORD_ID = '__NETOPS_INVENTORY__';
        let inventoryState = { ontStock: 124, materials: [{ name: 'Kabel Dropcore', quantity: 18, unit: 'Roll' }] };


        function setAuthMessage(message, ok=false) {
            const el = document.getElementById('authMessage');
            el.innerText = message || '';
            el.className = `text-xs mt-4 text-center ${ok ? 'text-emerald-600' : 'text-red-500'}`;
        }

        const ROLE_LABELS = {
            EXECUTIVE: 'Executive / Monitoring',
            SALES: 'Tim Sales',
            ADMIN: 'Admin Operasional',
            TECH: 'Teknisi Lapangan'
        };

        function setRoleSelector(roles, selected) {
            const el = document.getElementById('roleSelector');
            if (!el) return;
            el.innerHTML = roles.map(r => `<option value="${r}">${r === 'EXECUTIVE' ? '📊' : r === 'SALES' ? '💼' : r === 'ADMIN' ? '📋' : '🔧'} ${ROLE_LABELS[r]}</option>`).join('');
            el.value = selected || roles[0];
            document.getElementById('roleBadge').innerText = `Role: ${ROLE_LABELS[el.value] || el.value}`;
        }

        async function loadUserProfile() {
            if (!supabaseClient || !currentSession) return;
            const { data, error } = await supabaseClient.from('profiles').select('id,email,role,full_name').eq('id', currentSession.user.id).maybeSingle();
            if (error) {
                console.warn('Profile belum tersedia:', error.message);
                userProfile = { role: 'SALES' };
            } else {
                userProfile = data || { role: 'SALES' };
            }
            const role = userProfile.role || 'SALES';
            activeRole = role;
            setRoleSelector([role], role);
            const roleText = document.getElementById('activeUserRoleText');
            if (roleText) roleText.innerText = `Modus: ${ROLE_LABELS[role] || role} | ${currentSession.user.email || ''}`;
        }

        function initSupabaseClient() {
            if (!window.supabase || !SUPABASE_URL || !SUPABASE_KEY) {
                setAuthMessage('Layanan login belum tersedia. Coba muat ulang halaman.');
                return false;
            }
            supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
                auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true }
            });
            return true;
        }

        async function handleLogin(e) {
            e.preventDefault();
            if (!supabaseClient) return setAuthMessage('Layanan login belum tersedia. Muat ulang halaman atau hubungi administrator.');
            const btn = document.getElementById('loginBtn');
            btn.disabled = true; btn.innerText = 'Memproses...';
            const { error } = await supabaseClient.auth.signInWithPassword({
                email: document.getElementById('authEmail').value.trim(),
                password: document.getElementById('authPassword').value
            });
            if (error) setAuthMessage(error.message);
            btn.disabled = false; btn.innerText = 'Masuk';
        }

        async function handleSignup() {
            if (!supabaseClient) return setAuthMessage('Layanan login belum tersedia. Muat ulang halaman atau hubungi administrator.');
            const email = document.getElementById('authEmail').value.trim();
            const password = document.getElementById('authPassword').value;
            if (!email || password.length < 6) return setAuthMessage('Isi email dan password minimal 6 karakter.');
            const { error } = await supabaseClient.auth.signUp({ email, password });
            if (error) setAuthMessage(error.message);
            else setAuthMessage('Akun berhasil dibuat. Jika verifikasi email aktif, cek inbox Anda.', true);
        }

        async function handleLogout() {
            if (supabaseClient) await supabaseClient.auth.signOut();
        }

        function applyRolePermissions() {
            const allowedTabs = {
                EXECUTIVE: ['dashboard','inventory'],
                SALES: ['sales'],
                ADMIN: ['dashboard','admin','inventory'],
                TECH: ['tech']
            }[activeRole] || ['dashboard'];
            document.querySelectorAll('.nav-btn').forEach(btn => {
                const id = (btn.id || '').replace('nav-','');
                btn.classList.toggle('hidden', !allowedTabs.includes(id));
            });
            const selector = document.getElementById('roleSelector');
            if (selector) selector.value = activeRole;
            const first = allowedTabs[0];
            if (first) switchTab(first, true);
        }

        async function showAuthenticatedUI(session) {
            currentSession = session;
            document.getElementById('authOverlay').classList.add('hidden');
            await loadUserProfile();
            const email = session?.user?.email || '';
            const roleText = document.getElementById('activeUserRoleText');
            if (roleText) roleText.innerText = `Modus: ${ROLE_LABELS[activeRole] || activeRole} | ${email}`;
            applyRolePermissions();
        }

        function showLoginUI() {
            document.getElementById('authOverlay').classList.remove('hidden');
        }

        async function loadDataFromSupabase() {
            if (!supabaseClient) return;
            const { data, error } = await supabaseClient
                .from('isp_records')
                .select('id,data,updated_at,created_by')
                .order('updated_at', { ascending: false });
            if (error) {
                console.error(error);
                setAuthMessage(`Database belum siap: ${error.message}`);
                return;
            }
            const rows = data || [];
            const inventoryRow = rows.find(row => row.id === INVENTORY_RECORD_ID);
            if (inventoryRow?.data) inventoryState = {
                ontStock: Number(inventoryRow.data.ontStock) || 0,
                materials: Array.isArray(inventoryRow.data.materials) ? inventoryRow.data.materials : []
            };
            appData = rows.filter(row => row.id !== INVENTORY_RECORD_ID).map(row => row.data).filter(Boolean);
            localStorage.setItem('isp_ops_data', JSON.stringify(appData));
            localStorage.setItem('isp_inventory_state', JSON.stringify(inventoryState));
            refreshAllViews();
        }

        async function uploadToStorage(file, woId, label) {
            if (!file || !supabaseClient || !currentSession) return null;
            if (!file.type.startsWith('image/')) throw new Error(`${label}: file harus berupa gambar.`);
            if (file.size > 8 * 1024 * 1024) throw new Error(`${label}: ukuran maksimal 8 MB.`);
            const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
            const path = `${currentSession.user.id}/${woId}/${label}-${Date.now()}.${ext}`;
            const { error } = await supabaseClient.storage.from('tech-documents').upload(path, file, { upsert: true, contentType: file.type });
            if (error) throw error;
            return path;
        }

        async function getSignedStorageUrl(path, expiresIn = 3600) {
            if (!path || !supabaseClient) return path || '';
            if (/^https?:\/\//.test(path) || path.startsWith('data:')) return path;
            const { data, error } = await supabaseClient.storage.from('tech-documents').createSignedUrl(path, expiresIn);
            if (error) { console.warn('Signed URL error:', error.message); return ''; }
            return data?.signedUrl || '';
        }

        async function saveInventoryState() {
            localStorage.setItem('isp_inventory_state', JSON.stringify(inventoryState));
            if (!supabaseClient || !currentSession) return;
            const { error } = await supabaseClient.from('isp_records').upsert({
                id: INVENTORY_RECORD_ID,
                data: inventoryState,
                updated_at: new Date().toISOString(),
                created_by: currentSession.user.id
            }, { onConflict: 'id' });
            if (error) {
                console.error('Inventory save error:', error);
                alert('Stok tersimpan di perangkat ini, tetapi gagal sinkron ke Supabase: ' + error.message);
            }
        }

        async function saveData(changedItem = null) {
            localStorage.setItem('isp_ops_data', JSON.stringify(appData));
            updateDashboardStats();
            if (!supabaseClient || !currentSession) return;

            let itemsToSave = changedItem ? [changedItem] : appData;
            if (userProfile?.role === 'SALES' && !changedItem) {
                console.warn('Sales saveData dipanggil tanpa item; dibatalkan agar tidak menulis ulang data lain.');
                return;
            }
            const rows = itemsToSave.map(item => ({
                id: item.id,
                data: item,
                updated_at: new Date().toISOString(),
                created_by: item.created_by || currentSession.user.id
            }));
            if (!rows.length) return;
            const { error } = await supabaseClient.from('isp_records').upsert(rows, { onConflict: 'id' });
            if (error) {
                console.error('Supabase save error:', error);
                alert('Gagal sinkron ke Supabase: ' + error.message);
            }
        }

        async function deleteDataFromSupabase(id) {
            if (!supabaseClient || !currentSession) return;
            const { error } = await supabaseClient.from('isp_records').delete().eq('id', id);
            if (error) alert('Gagal menghapus dari Supabase: ' + error.message);
        }

        async function seedDemoData() {
            if (!confirm('Masukkan kembali data demo ke database online?')) return;
            appData = JSON.parse(JSON.stringify(initialSeedData));
            await saveData();
            refreshAllViews();
            alert('Data demo berhasil dimasukkan ke Supabase!');
        }

        // --- CORE VIEW & ROLE SWITCHING LOGIC ---
        function switchRole(role) {
            const allowed = userProfile?.role ? [userProfile.role] : [];
            if (allowed.length && !allowed.includes(role)) {
                document.getElementById('roleSelector').value = activeRole;
                return;
            }
            activeRole = role;
            document.getElementById('roleBadge').innerText = `Role: ${ROLE_LABELS[role] || role}`;
            document.getElementById('activeUserRoleText').innerText = `Modus: ${ROLE_LABELS[role] || role}`;
            applyRolePermissions();
            
            if (role === 'EXECUTIVE') switchTab('dashboard');
            else if (role === 'SALES') switchTab('sales');
            else if (role === 'ADMIN') switchTab('admin');
            else if (role === 'TECH') switchTab('tech');
        }

        function switchTab(tabId, internal = false) {
            if (!internal) {
                const allowedTabs = {
                    EXECUTIVE: ['dashboard','inventory'],
                    SALES: ['sales'],
                    ADMIN: ['dashboard','admin','inventory'],
                    TECH: ['tech']
                }[activeRole] || [];
                if (!allowedTabs.includes(tabId)) return;
            }
            document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
            document.querySelectorAll('.nav-btn').forEach(el => {
                el.classList.remove('bg-blue-600', 'text-white');
                el.classList.add('text-slate-300');
            });

            document.getElementById(`tab-${tabId}`).classList.remove('hidden');
            const activeNav = document.getElementById(`nav-${tabId}`);
            if (activeNav) {
                activeNav.classList.add('bg-blue-600', 'text-white');
                activeNav.classList.remove('text-slate-300');
            }

            refreshAllViews();
        }

        function toggleDarkMode() {
            document.documentElement.classList.toggle('dark');
            const isDark = document.documentElement.classList.contains('dark');
            document.getElementById('themeIconDark').classList.toggle('hidden', !isDark);
            document.getElementById('themeIconLight').classList.toggle('hidden', isDark);
        }

        function refreshAllViews() {
            updateDashboardStats();
            renderSalesTable();
            renderAdminTable();
            renderTechList();
            renderInventoryTable();
            lucide.createIcons();
        }

        // --- DASHBOARD STATS & PIPELINE FLOW ---
        function updateDashboardStats() {
            const total = appData.length;
            const pending = appData.filter(d => d.status === 'PENDING').length;
            const scheduled = appData.filter(d => d.status === 'SCHEDULED').length;
            const inProgress = appData.filter(d => d.status === 'IN_PROGRESS').length;
            const completed = appData.filter(d => d.status === 'COMPLETED').length;

            document.getElementById('statTotal').innerText = total;
            document.getElementById('statPending').innerText = pending;
            document.getElementById('statScheduled').innerText = scheduled;
            document.getElementById('statInProgress').innerText = inProgress;
            document.getElementById('statCompleted').innerText = completed;

            // Render Pipeline Columns
            const container = document.getElementById('pipelineContainer');
            container.innerHTML = '';

            const columns = [
                { key: 'PENDING', title: '1. Verifikasi Sales/Admin', color: 'border-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/30' },
                { key: 'SCHEDULED', title: '2. Terjadwal (WO)', color: 'border-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/30' },
                { key: 'IN_PROGRESS', title: '3. Instalasi Lapangan', color: 'border-indigo-500', bg: 'bg-indigo-50 dark:bg-indigo-950/30' },
                { key: 'COMPLETED', title: '4. Selesai (Aktivasi)', color: 'border-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/30' }
            ];

            columns.forEach(col => {
                const items = appData.filter(d => d.status === col.key);
                let itemsHtml = items.map(item => `
                    <div class="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm text-xs space-y-1">
                        <div class="flex justify-between items-center font-bold">
                            <span>${item.id}</span>
                            <span class="text-[10px] text-slate-400">${item.custReqDate || ''}</span>
                        </div>
                        <p class="font-semibold text-slate-800 dark:text-slate-100">${item.custName}</p>
                        <p class="text-[11px] text-slate-500 truncate">${item.custPackage.split('-')[0]}</p>
                        ${item.status === 'COMPLETED' ? `<button onclick="openBaaModal('${item.id}')" class="text-[10px] text-blue-600 dark:text-blue-400 hover:underline font-bold mt-1 block">📄 Lihat BAA / Cetak</button>` : ''}
                    </div>
                `).join('');

                if (items.length === 0) itemsHtml = `<p class="text-xs text-slate-400 italic py-2 text-center">Kosong</p>`;

                container.innerHTML += `
                    <div class="p-3 rounded-2xl border-t-4 ${col.color} ${col.bg} space-y-3">
                        <div class="flex justify-between items-center">
                            <h4 class="font-bold text-xs uppercase text-slate-700 dark:text-slate-300">${col.title}</h4>
                            <span class="text-xs bg-white dark:bg-slate-800 px-2 py-0.5 rounded-full font-bold shadow-xs">${items.length}</span>
                        </div>
                        <div class="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                            ${itemsHtml}
                        </div>
                    </div>
                `;
            });
        }

        // --- SALES HUB LOGIC ---
        function renderSalesTable() {
            const body = document.getElementById('salesTableBody');
            const search = document.getElementById('salesSearchInput').value.toLowerCase();
            body.innerHTML = '';

            const filtered = appData.filter(d => 
                d.custName.toLowerCase().includes(search) || 
                d.custIdentity.includes(search) || 
                d.custPhone.includes(search) || 
                d.custAddress.toLowerCase().includes(search)
            );

            if (filtered.length === 0) {
                body.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-slate-400">Tidak ada pendaftaran pelanggan.</td></tr>`;
                return;
            }

            filtered.forEach(d => {
                let statusBadge = `<span class="bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 text-xs px-2.5 py-1 rounded-full font-medium">Menunggu Verifikasi</span>`;
                if (d.status === 'SCHEDULED') statusBadge = `<span class="bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 text-xs px-2.5 py-1 rounded-full font-medium">Terjadwal</span>`;
                if (d.status === 'IN_PROGRESS') statusBadge = `<span class="bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 text-xs px-2.5 py-1 rounded-full font-medium">Proses Pasang</span>`;
                if (d.status === 'COMPLETED') statusBadge = `<span class="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs px-2.5 py-1 rounded-full font-medium">Selesai Aktivasi</span>`;
                if (d.status === 'CANCELLED') statusBadge = `<span class="bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 text-xs px-2.5 py-1 rounded-full font-medium">WO Dibatalkan</span>`;

                body.innerHTML += `
                    <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td class="p-4">
                            <span class="font-bold text-blue-600 dark:text-blue-400">${d.id}</span>
                            <p class="text-[11px] text-slate-400">${d.createdDate}</p>
                        </td>
                        <td class="p-4">
                            <p class="font-semibold text-slate-800 dark:text-slate-100">${d.custName}</p>
                            <p class="text-xs text-slate-500">NIK: ${d.custIdentity}</p>
                            <p class="text-xs text-slate-500">WA: ${d.custPhone}</p>
                        </td>
                        <td class="p-4 font-medium text-slate-700 dark:text-slate-300">${d.custPackage}</td>
                        <td class="p-4 max-w-xs text-slate-600 dark:text-slate-400">
                            <p class="truncate" title="${d.custAddress}">${d.custAddress}</p>
                            <p class="text-[10px] text-slate-400">Coord: ${d.custCoords || '-'}</p>
                        </td>
                        <td class="p-4">${statusBadge}</td>
                        <td class="p-4 text-center">
                            <div class="flex items-center justify-center gap-1.5">
                                ${d.status !== 'COMPLETED' && d.status !== 'CANCELLED' ? `<button onclick="openSalesEditWo('${d.id}')" class="px-2.5 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-semibold" title="Edit data WO"><i data-lucide="pencil" class="w-3.5 h-3.5 inline"></i> Edit WO</button>` : ''}
                                ${d.status !== 'COMPLETED' && d.status !== 'CANCELLED' ? `<button onclick="cancelSalesWo('${d.id}')" class="px-2.5 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-lg text-xs font-semibold" title="Batalkan WO"><i data-lucide="ban" class="w-3.5 h-3.5 inline"></i> Cancel</button>` : ''}
                                ${d.status === 'CANCELLED' ? `<span class="text-[11px] text-slate-400">Dibatalkan</span>` : ''}
                                ${d.status === 'COMPLETED' ? `<span class="text-[11px] text-emerald-600">Final</span>` : ''}
                            </div>
                        </td>
                    </tr>
                `;
            });
            lucide.createIcons();
        }

        function openRegistrationModal() {
            editingSalesWoId = null;
            document.getElementById('registrationForm').reset();
            document.getElementById('registrationModalTitle').lastChild.textContent = ' Form Registration Pelanggan Baru';
            document.getElementById('registrationSubmitBtn').textContent = 'Kirim ke Admin Hub';
            document.getElementById('registrationModal').classList.remove('hidden');
        }

        function openSalesEditWo(id) {
            if (activeRole !== 'SALES') return alert('Aksi ini hanya tersedia untuk role Sales.');
            const d = appData.find(x => x.id === id);
            if (!d || ['COMPLETED','CANCELLED'].includes(d.status)) return alert('WO selesai atau dibatalkan tidak dapat diedit.');
            editingSalesWoId = id;
            document.getElementById('custName').value = d.custName || '';
            document.getElementById('custIdentity').value = d.custIdentity || '';
            document.getElementById('custPhone').value = d.custPhone || '';
            document.getElementById('custPackage').value = d.custPackage || '';
            document.getElementById('custAddress').value = d.custAddress || '';
            document.getElementById('custCoords').value = d.custCoords || '';
            document.getElementById('custReqDate').value = d.custReqDate || '';
            document.getElementById('registrationModalTitle').lastChild.textContent = ` Edit Work Order ${id}`;
            document.getElementById('registrationSubmitBtn').textContent = 'Simpan Perubahan WO';
            document.getElementById('registrationModal').classList.remove('hidden');
        }

        async function cancelSalesWo(id) {
            if (activeRole !== 'SALES') return alert('Aksi ini hanya tersedia untuk role Sales.');
            const d = appData.find(x => x.id === id);
            if (!d || ['COMPLETED','CANCELLED'].includes(d.status)) return alert('WO selesai atau sudah dibatalkan tidak dapat dibatalkan lagi.');
            const reason = prompt(`Alasan pembatalan WO ${id}:`);
            if (reason === null) return;
            if (!reason.trim()) return alert('Alasan pembatalan wajib diisi.');
            if (!confirm(`Yakin membatalkan WO ${id} untuk ${d.custName}?`)) return;
            d.status = 'CANCELLED';
            d.cancelledAt = new Date().toISOString();
            d.cancelledByRole = 'SALES';
            d.cancelReason = reason.trim();
            // Kembalikan stok ONT satu kali jika perangkat sudah dialokasikan pada WO ini.
            if (d.modemSN && !d.ontStockReturned) {
                inventoryState.ontStock = Number(inventoryState.ontStock || 0) + 1;
                d.ontStockReturned = true;
                await saveInventoryState();
            }
            await saveData(d);
            refreshAllViews();
            alert(`WO ${id} berhasil dibatalkan.`);
        }

        function closeRegistrationModal() {
            document.getElementById('registrationModal').classList.add('hidden');
            editingSalesWoId = null;
        }

        function autoDetectCoords() {
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(pos => {
                    document.getElementById('custCoords').value = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
                }, () => {
                    document.getElementById('custCoords').value = "-6.175392, 106.827153";
                });
            } else {
                document.getElementById('custCoords').value = "-6.175392, 106.827153";
            }
        }

        async function saveCustomerRegistration(e) {
            e.preventDefault();
            const customerFields = {
                custName: document.getElementById('custName').value.trim(),
                custIdentity: document.getElementById('custIdentity').value.trim(),
                custPhone: document.getElementById('custPhone').value.trim(),
                custPackage: document.getElementById('custPackage').value,
                custAddress: document.getElementById('custAddress').value.trim(),
                custCoords: document.getElementById('custCoords').value.trim(),
                custReqDate: document.getElementById('custReqDate').value
            };
            if (editingSalesWoId) {
                const existing = appData.find(d => d.id === editingSalesWoId);
                if (!existing || ['COMPLETED','CANCELLED'].includes(existing.status)) return alert('WO tidak dapat diedit pada status saat ini.');
                Object.assign(existing, customerFields, { salesEditedAt: new Date().toISOString() });
                await saveData(existing);
                refreshAllViews();
                closeRegistrationModal();
                document.getElementById('registrationForm').reset();
                alert(`Perubahan WO ${existing.id} berhasil disimpan.`);
                return;
            }
            const newId = `WO-2026-${(appData.length + 1).toString().padStart(3, '0')}`;
            const newCust = {
                id: newId, ...customerFields,
                status: 'PENDING',
                salesName: currentSession?.user?.email || 'Tim Sales Operational',
                created_by: currentSession?.user?.id || null,
                createdDate: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
            };
            appData.unshift(newCust);
            await saveData(newCust);
            refreshAllViews();
            closeRegistrationModal();
            document.getElementById('registrationForm').reset();
            alert(`Pendaftaran ${newCust.custName} berhasil dibuat dengan ID: ${newId}. Data siap diproses Admin.`);
        }

        async function deleteRegistration(id) {
            if (confirm(`Hapus data pendaftaran ${id}?`)) {
                appData = appData.filter(d => d.id !== id);
                await deleteDataFromSupabase(id);
                await saveData();
                refreshAllViews();
            }
        }

        // --- ADMIN OPERATIONS LOGIC ---
        function renderAdminTable() {
            const body = document.getElementById('adminTableBody');
            body.innerHTML = '';

            appData.forEach(d => {
                let actionBtn = '';
                if (d.status === 'PENDING') {
                    actionBtn = `<button onclick="openScheduleModal('${d.id}')" class="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm">Jadwalkan & Buat WO</button>`;
                } else {
                    actionBtn = `<button onclick="openScheduleModal('${d.id}')" class="px-3 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-xs rounded-xl font-medium">Edit WO & SN</button>`;
                }

                body.innerHTML += `
                    <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td class="p-4 font-bold text-blue-600 dark:text-blue-400">${d.id}</td>
                        <td class="p-4">
                            <p class="font-semibold text-slate-800 dark:text-slate-100">${d.custName}</p>
                            <p class="text-xs text-slate-500">WA: ${d.custPhone}</p>
                        </td>
                        <td class="p-4 text-xs font-medium">${d.custPackage}</td>
                        <td class="p-4 text-xs text-slate-600 dark:text-slate-300">${d.custReqDate}</td>
                        <td class="p-4">
                            <span class="text-xs font-semibold px-2.5 py-1 rounded-full ${d.status === 'PENDING' ? 'bg-amber-100 text-amber-700' : d.status === 'CANCELLED' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">
                                ${d.status === 'PENDING' ? 'Belum Dibuat WO' : d.status === 'CANCELLED' ? 'WO Dibatalkan' : 'WO Terbit'}
                            </span>
                        </td>
                        <td class="p-4 text-center">${actionBtn}</td>
                    </tr>
                `;
            });
            lucide.createIcons();
        }

        function generateRandomSN() {
            const prefixes = ['ZTEG', 'HWTC', 'FBRN', 'NOPS'];
            const randPrefix = prefixes[Math.floor(Math.random() * prefixes.length)];
            const randHex = Math.floor(Math.random()*16777215).toString(16).toUpperCase().padStart(8, '0');
            document.getElementById('schModemSN').value = `${randPrefix}-${randHex}`;
            document.getElementById('schModemMac').value = `00:${Math.floor(Math.random()*89+10)}:${Math.floor(Math.random()*89+10)}:${Math.floor(Math.random()*89+10)}:AA:BB`;
        }

        function openScheduleModal(id) {
            const data = appData.find(d => d.id === id);
            if (!data) return;

            document.getElementById('schTargetId').value = data.id;
            document.getElementById('scheduleCustSubtitle').innerText = `ID WO: ${data.id} - ${data.custName}`;
            document.getElementById('schCustDetailSummary').innerText = `${data.custName} | ${data.custPackage} | Alamat: ${data.custAddress}`;
            
            if (data.modemSN) document.getElementById('schModemSN').value = data.modemSN;
            else generateRandomSN();

            if (data.modemMac) document.getElementById('schModemMac').value = data.modemMac;
            document.getElementById('schNotes').value = data.schNotes || '';

            document.getElementById('scheduleModal').classList.remove('hidden');
        }

        function closeScheduleModal() { document.getElementById('scheduleModal').classList.add('hidden'); }

        async function saveScheduleAndGenerateWO(e) {
            e.preventDefault();
            const id = document.getElementById('schTargetId').value;
            const data = appData.find(d => d.id === id);
            if (!data) return;
            const newSn = document.getElementById('schModemSN').value.trim().toUpperCase();
            const newMac = document.getElementById('schModemMac').value.trim().toUpperCase();
            const isNewAllocation = !data.modemSN;
            if (isNewAllocation && Number(inventoryState.ontStock) < 1) {
                alert('Stok ONT habis. Silakan input stok ONT terlebih dahulu di menu Stok Modem & Perangkat.');
                return;
            }
            if (!newSn || !newMac) {
                alert('Serial Number dan MAC Address wajib diisi.');
                return;
            }
            const duplicate = appData.find(d => d.id !== id && d.modemSN && d.modemSN.toUpperCase() === newSn);
            if (duplicate) {
                alert('Serial Number tersebut sudah digunakan pada ' + duplicate.id + '.');
                return;
            }

            data.techTeam = document.getElementById('schTechTeam').value;
            data.schDateTime = document.getElementById('schDateTime').value;
            data.modemSN = newSn;
            data.modemMac = newMac;
            data.schNotes = document.getElementById('schNotes').value;
            data.status = 'IN_PROGRESS';
            if (isNewAllocation) inventoryState.ontStock = Math.max(0, Number(inventoryState.ontStock) - 1);

            await saveData(data);
            if (isNewAllocation) await saveInventoryState();
            refreshAllViews();
            closeScheduleModal();
            alert(`Work Order Digital (${id}) berhasil terbit. Stok ONT tersisa ${inventoryState.ontStock} unit.`);
        }

        // --- TECHNICIAN FIELD PORTAL & SIGNATURE LOGIC ---
        function renderTechList() {
            const grid = document.getElementById('techOrdersGrid');
            const filterTeam = document.getElementById('techFilterSelect').value;
            grid.innerHTML = '';

            const techWoList = appData.filter(d => (d.status === 'SCHEDULED' || d.status === 'IN_PROGRESS' || d.status === 'COMPLETED') && (filterTeam === 'ALL' || d.techTeam === filterTeam));

            if (techWoList.length === 0) {
                grid.innerHTML = `<p class="col-span-full text-center text-slate-400 py-10">Tidak ada Work Order aktif untuk teknisi ini.</p>`;
                return;
            }

            techWoList.forEach(d => {
                const isDone = d.status === 'COMPLETED';
                grid.innerHTML += `
                    <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
                        <div class="flex justify-between items-start">
                            <div>
                                <span class="text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 px-2.5 py-0.5 rounded-full">${d.id}</span>
                                <h3 class="font-bold text-base mt-1">${d.custName}</h3>
                            </div>
                            <span class="text-xs font-semibold px-2.5 py-1 rounded-full ${isDone ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700'}">
                                ${isDone ? 'Selesai ✓' : 'Tugas Aktif'}
                            </span>
                        </div>

                        <div class="text-xs space-y-1 text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 p-3 rounded-xl">
                            <p><strong>Alamat:</strong> ${d.custAddress}</p>
                            <p><strong>Paket:</strong> ${d.custPackage}</p>
                            <p><strong>Perangkat Modem:</strong> <span class="font-mono text-blue-600 font-bold">${d.modemSN || 'Belum di-assign'}</span></p>
                            <p><strong>Tim Assigned:</strong> ${d.techTeam || '-'}</p>
                        </div>

                        ${d.schNotes ? `
                            <div class="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 p-3">
                                <div class="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-xs mb-1">
                                    <i data-lucide="clipboard-list" class="w-4 h-4"></i> CATATAN KHUSUS DARI ADMIN
                                </div>
                                <p class="text-xs text-amber-900 dark:text-amber-200 whitespace-pre-wrap">${escapeHtml(d.schNotes)}</p>
                            </div>
                        ` : `
                            <div class="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 text-xs text-slate-400 italic">
                                Belum ada catatan khusus dari admin.
                            </div>
                        `}

                        <div class="flex gap-2 pt-1">
                            ${!isDone ? `
                                <button onclick="openTechExecutionModal('${d.id}')" class="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1 shadow-md shadow-blue-500/20">
                                    <i data-lucide="wrench" class="w-4 h-4"></i> Kerjakan & Upload Laporan
                                </button>
                            ` : `
                                <button onclick="openBaaModal('${d.id}')" class="flex-1 py-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-800 dark:text-slate-100 font-semibold rounded-xl text-xs flex items-center justify-center gap-1">
                                    <i data-lucide="file-text" class="w-4 h-4"></i> Pratinjau Berita Acara (BAA)
                                </button>
                            `}
                        </div>
                    </div>
                `;
            });
            lucide.createIcons();
        }

        function openTechExecutionModal(id) {
            const data = appData.find(d => d.id === id);
            if (!data) return;

            document.getElementById('techTargetId').value = data.id;
            document.getElementById('techWoBadge').innerText = data.id;
            document.getElementById('techCustNameDisplay').innerText = data.custName;
            document.getElementById('techCustAddressDisplay').innerText = `${data.custAddress} (Telp: ${data.custPhone})`;
            document.getElementById('techModemDisplay').innerText = `SN: ${data.modemSN || '-'} | MAC: ${data.modemMac || '-'}`;
            document.getElementById('techPackageDisplay').innerText = data.custPackage;

            document.getElementById('techExecutionModal').classList.remove('hidden');
            ['previewProgressPhoto','previewFrontPhoto','previewBackPhoto','previewSpeedtestPhoto'].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = '<span>Belum ada foto</span>'; });
            ['fileProgress','fileFront','fileBack','fileSpeedtest'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });

            // Initialize Signature Pad Canvas
            setTimeout(() => {
                const canvas = document.getElementById('signatureCanvas');
                canvas.width = canvas.parentElement.clientWidth - 16;
                canvas.height = 140;
                if (signaturePadInstance) signaturePadInstance.clear();
                else signaturePadInstance = new SignaturePad(canvas, { backgroundColor: 'rgb(255, 255, 255)' });
            }, 200);
        }

        function closeTechExecutionModal() { document.getElementById('techExecutionModal').classList.add('hidden'); }

        function clearSignaturePad() {
            if (signaturePadInstance) signaturePadInstance.clear();
        }

        function handleImagePreview(input, containerId) {
            const container = document.getElementById(containerId);
            if (input.files && input.files[0]) {
                const reader = new FileReader();
                reader.onload = function(e) {
                    container.innerHTML = `<img src="${e.target.result}" class="h-full w-full object-cover rounded-lg">`;
                };
                reader.readAsDataURL(input.files[0]);
            }
        }

        async function submitTechReport(e) {
            e.preventDefault();
            const id = document.getElementById('techTargetId').value;
            const data = appData.find(d => d.id === id);

            if (signaturePadInstance && signaturePadInstance.isEmpty()) {
                alert('Tanda Tangan Digital Customer Wajib Diisi!');
                return;
            }
            if (!data) return;

            const btn = e.submitter;
            if (btn) { btn.disabled = true; btn.innerText = 'Upload & Simpan...'; }
            try {
                const progressFile = document.getElementById('fileProgress').files[0];
                const frontFile = document.getElementById('fileFront').files[0];
                const backFile = document.getElementById('fileBack').files[0];
                const speedtestFile = document.getElementById('fileSpeedtest').files[0];
                if (!progressFile || !frontFile || !backFile) {
                    throw new Error('Tiga foto dokumentasi instalasi wajib diupload sebelum laporan diselesaikan.');
                }
                if (!speedtestFile) {
                    throw new Error('Foto hasil Speedtest wajib diupload sebelum laporan diselesaikan.');
                }

                const [progressImg, frontImg, backImg, speedtestImg] = await Promise.all([
                    uploadToStorage(progressFile, id, 'progress'),
                    uploadToStorage(frontFile, id, 'front'),
                    uploadToStorage(backFile, id, 'back'),
                    uploadToStorage(speedtestFile, id, 'speedtest')
                ]);

                const sigDataUrl = signaturePadInstance.toDataURL('image/png');
                const sigBlob = await (await fetch(sigDataUrl)).blob();
                const signatureFile = new File([sigBlob], 'signature.png', { type: 'image/png' });
                const signatureImg = await uploadToStorage(signatureFile, id, 'signature');

                data.report = {
                    progressImg: progressImg || data.report?.progressImg || '',
                    frontImg: frontImg || data.report?.frontImg || '',
                    backImg: backImg || data.report?.backImg || '',
                    speedtestImg: speedtestImg || data.report?.speedtestImg || '',
                    signatureImg: signatureImg || data.report?.signatureImg || ''
                };
                data.status = 'COMPLETED';
                await saveData(data);
                refreshAllViews();
                closeTechExecutionModal();
                confetti({ particleCount: 80, spread: 60, origin: { y: 0.7 } });
                alert(`Pemasangan internet untuk customer ${data.custName} berhasil disimpan online!`);
            } catch (err) {
                console.error(err);
                alert('Gagal upload laporan ke Supabase: ' + (err.message || err));
            } finally {
                if (btn) { btn.disabled = false; btn.innerText = 'Submit Report & Tandai Selesai'; }
            }
        }

        // --- INVENTORY LOGIC ---
        async function restockOnt(e) {
            e.preventDefault();
            const qty = Number(document.getElementById('ontRestockQty').value);
            if (!Number.isInteger(qty) || qty < 1) return alert('Jumlah ONT harus bilangan bulat minimal 1.');
            inventoryState.ontStock = Number(inventoryState.ontStock || 0) + qty;
            await saveInventoryState();
            document.getElementById('ontRestockQty').value = '';
            renderInventoryTable();
            alert(`Stok ONT berhasil ditambahkan ${qty} unit. Total stok: ${inventoryState.ontStock} unit.`);
        }

        function renderInventoryTable() {
            const body = document.getElementById('inventoryTableBody');
            body.innerHTML = '';
            const allocated = appData.filter(d => d.modemSN);
            document.getElementById('invAllocatedCount').innerText = `${allocated.length} Unit`;
            document.getElementById('invOntStock').innerText = `${Number(inventoryState.ontStock || 0)} Unit`;


            if (allocated.length === 0) {
                body.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-slate-400">Belum ada modem teralokasi.</td></tr>`;
                return;
            }
            allocated.forEach(d => {
                body.innerHTML += `
                    <tr>
                        <td class="py-3 font-mono font-bold text-blue-600 dark:text-blue-400">${escapeHtml(d.modemSN)}</td>
                        <td class="py-3 font-mono text-xs text-slate-500">${escapeHtml(d.modemMac || '-')}</td>
                        <td class="py-3 text-xs">ONT Router Fiber Wi-Fi Dual Band</td>
                        <td class="py-3 text-xs font-medium">${escapeHtml(d.custName)} (${escapeHtml(d.id)})</td>
                        <td class="py-3"><span class="text-[10px] font-bold px-2 py-0.5 rounded ${d.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}">${escapeHtml(d.status)}</span></td>
                    </tr>`;
            });
        }

        function escapeHtml(value) {
            return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
        }

        // --- BAA / PRINT PREVIEW MODAL ---
        async function openBaaModal(id) {
            const data = appData.find(d => d.id === id);
            if (!data) return;

            document.getElementById('baaWoNumber').innerText = data.id;
            document.getElementById('baaDate').innerText = `Tanggal: ${data.createdDate}`;
            document.getElementById('baaCustName').innerText = data.custName;
            document.getElementById('baaCustId').innerText = data.custIdentity;
            document.getElementById('baaCustPhone').innerText = data.custPhone;
            document.getElementById('baaCustAddress').innerText = data.custAddress;
            document.getElementById('baaPackage').innerText = data.custPackage;
            document.getElementById('baaModemSn').innerText = data.modemSN || '-';
            document.getElementById('baaModemMac').innerText = data.modemMac || '-';
            document.getElementById('baaTechTeam').innerText = data.techTeam || 'Tim Teknisi';
            document.getElementById('baaCustSignName').innerText = data.custName;

            if (data.report) {
                const [progressUrl, frontUrl, backUrl, signatureUrl, speedtestUrl] = await Promise.all([
                    getSignedStorageUrl(data.report.progressImg),
                    getSignedStorageUrl(data.report.frontImg),
                    getSignedStorageUrl(data.report.backImg),
                    getSignedStorageUrl(data.report.signatureImg),
                    getSignedStorageUrl(data.report.speedtestImg)
                ]);
                document.getElementById('baaImgSpeedtest').src = speedtestUrl || '';
                document.getElementById('baaImgProgress').src = progressUrl;
                document.getElementById('baaImgFront').src = frontUrl;
                document.getElementById('baaImgBack').src = backUrl;
                document.getElementById('baaImgSignature').src = signatureUrl;
            }

            document.getElementById('baaModal').classList.remove('hidden');
        }

        function closeBaaModal() { document.getElementById('baaModal').classList.add('hidden'); }

        // Application Startup
        window.onload = async function() {
            if (!initSupabaseClient()) {
                showLoginUI();
                return;
            }
            supabaseClient.auth.onAuthStateChange(async (_event, session) => {
                if (session) {
                    await showAuthenticatedUI(session);
                    await loadDataFromSupabase();
                } else {
                    currentSession = null;
                    showLoginUI();
                }
            });
            const { data } = await supabaseClient.auth.getSession();
            if (data.session) {
                await showAuthenticatedUI(data.session);
                await loadDataFromSupabase();
            } else {
                showLoginUI();
            }
            lucide.createIcons();
        };
