/* Cutting Bro — Unisex Salon (Thiruvananthapuram) Interactive Engine */

const SERVICES = [
    { id: 'men-cut', name: "Executive Fade & Precision Cut", price: '₹599', duration: '45 Mins', category: 'Men' },
    { id: 'men-beard', name: "Beard Sculpt & Hot Towel Shave", price: '₹399', duration: '30 Mins', category: 'Men' },
    { id: 'women-cut', name: "Couture Haircut & Signature Blowout", price: '₹999', duration: '60 Mins', category: 'Women' },
    { id: 'balayage', name: "Balayage & Gloss Colour Melt", price: '₹4,499', duration: '150 Mins', category: 'Women' },
    { id: 'keratin', name: "Keratin & Nanoplastia Therapy", price: '₹4,999', duration: '150 Mins', category: 'Unisex' },
    { id: 'hair-spa', name: "Botanical Scalp Detox & Spa", price: '₹1,499', duration: '60 Mins', category: 'Unisex' },
    { id: 'facial', name: "Hydra-Radiance Signature Facial", price: '₹1,999', duration: '60 Mins', category: 'Unisex' },
    { id: 'bridal', name: "Bridal Couture Hair & HD Glam", price: '₹14,999', duration: '180 Mins', category: 'Women' },
    { id: 'groom', name: "Groom Signature Makeover", price: '₹3,499', duration: '90 Mins', category: 'Men' }
];

const STYLISTS = [
    { id: 'any', name: "Any Available Master Stylist" },
    { id: 'rohan', name: "Rohan Menon (Creative Director)" },
    { id: 'aishwarya', name: "Aishwarya Nair (Colour & Keratin)" },
    { id: 'karthik', name: "Karthik Varma (Master Barber)" },
    { id: 'devika', name: "Devika S. (Bridal & Skin)" }
];

const TIME_SLOTS = [
    { label: '09:30 AM', hour24: 9.5, weekdayOnly: true },
    { label: '10:30 AM', hour24: 10.5, weekdayOnly: false },
    { label: '11:30 AM', hour24: 11.5, weekdayOnly: false },
    { label: '12:30 PM', hour24: 12.5, weekdayOnly: false },
    { label: '02:00 PM', hour24: 14.0, weekdayOnly: false },
    { label: '03:00 PM', hour24: 15.0, weekdayOnly: false },
    { label: '04:00 PM', hour24: 16.0, weekdayOnly: false },
    { label: '05:30 PM', hour24: 17.5, weekdayOnly: false },
    { label: '06:30 PM', hour24: 18.5, weekdayOnly: false },
    { label: '07:30 PM', hour24: 19.5, weekdayOnly: false }
];

const STORAGE_KEY = 'cutting_bro_tvm_bookings_v1';

const bookingState = {
    inline: { category: 'Unisex', selectedSlot: '' },
    modal: { category: 'Unisex', selectedSlot: '', offer: '' }
};

function getDateStringWithOffset(offsetDays = 0) {
    const dt = new Date();
    dt.setDate(dt.getDate() + offsetDays);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function getTodayDateString() {
    return getDateStringWithOffset(0);
}

function countOpenSlots(dateStr, stylistId) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const isSunday = new Date(y, m - 1, d).getDay() === 0;
    const occupied = getPreBookedSlots(dateStr, stylistId);
    let open = 0;
    TIME_SLOTS.forEach(slot => {
        const isClosedSun = isSunday && slot.weekdayOnly;
        const isPast = isSlotInPast(dateStr, slot.hour24);
        const isBooked = occupied.has(slot.label);
        if (!isClosedSun && !isPast && !isBooked) open += 1;
    });
    return open;
}

function getDefaultDateString() {
    const today = getDateStringWithOffset(0);
    // If fewer than 3 open slots remain today, default to tomorrow so plenty of open slots appear immediately
    if (countOpenSlots(today, 'any') < 3) {
        return getDateStringWithOffset(1);
    }
    return today;
}

function formatReadableDate(dateStr) {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
}

function loadUserBookings() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

function saveUserBooking(entry) {
    try {
        const existing = loadUserBookings();
        existing.push(entry);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
    } catch {
        // Ignore storage quota errors in restricted environments
    }
}

function getPreBookedSlots(dateStr, stylistId) {
    // Deterministic realistic studio occupancy per date + stylist
    const booked = new Set();
    if (!dateStr) return booked;

    let seed = 0;
    const key = `${dateStr}-${stylistId}`;
    for (let i = 0; i < key.length; i++) {
        seed = (seed * 31 + key.charCodeAt(i)) % 997;
    }

    // Mark 2 realistic slots as already occupied for specific stylists, 1 for 'any'
    const count = stylistId === 'any' ? 1 : 2;
    for (let k = 0; k < count; k++) {
        const idx = (seed + k * 3) % TIME_SLOTS.length;
        booked.add(TIME_SLOTS[idx].label);
    }

    // Add slots booked in this browser session
    const userBookings = loadUserBookings();
    userBookings.forEach(b => {
        if (b.date === dateStr && (b.stylistId === stylistId || stylistId === 'any' || b.stylistId === 'any')) {
            booked.add(b.slot);
        }
    });

    return booked;
}

function isSlotInPast(dateStr, hour24) {
    const todayStr = getTodayDateString();
    if (dateStr !== todayStr) return false;
    const now = new Date();
    const currentDecimalHour = now.getHours() + now.getMinutes() / 60;
    // Require at least 30 mins notice
    return hour24 <= currentDecimalHour + 0.5;
}

function populateBookingControls(prefix) {
    const serviceEl = document.getElementById(`${prefix}Service`);
    const stylistEl = document.getElementById(`${prefix}Stylist`);
    const dateEl = document.getElementById(`${prefix}Date`);

    if (serviceEl && serviceEl.options.length === 0) {
        SERVICES.forEach(svc => {
            const opt = document.createElement('option');
            opt.value = svc.id;
            opt.textContent = `${svc.name} (${svc.price})`;
            serviceEl.appendChild(opt);
        });
        serviceEl.addEventListener('change', () => {
            const svc = SERVICES.find(s => s.id === serviceEl.value);
            if (svc) {
                syncCategoryForService(prefix, svc.category);
            }
            updateBookingSummary(prefix);
        });
    }

    if (stylistEl && stylistEl.options.length === 0) {
        STYLISTS.forEach(st => {
            const opt = document.createElement('option');
            opt.value = st.id;
            opt.textContent = st.name;
            stylistEl.appendChild(opt);
        });
        stylistEl.addEventListener('change', () => {
            bookingState[prefix].selectedSlot = '';
            document.getElementById(`${prefix}SelectedSlot`).value = '';
            renderTimeSlots(prefix);
            updateBookingSummary(prefix);
        });
    }

    if (dateEl) {
        const minDate = getTodayDateString();
        dateEl.min = minDate;
        if (!dateEl.value || dateEl.value < minDate) {
            dateEl.value = getDefaultDateString();
        }
        dateEl.addEventListener('change', () => {
            if (dateEl.value < minDate) {
                dateEl.value = minDate;
            }
            bookingState[prefix].selectedSlot = '';
            document.getElementById(`${prefix}SelectedSlot`).value = '';
            syncQuickDatePills(prefix);
            renderTimeSlots(prefix);
            updateBookingSummary(prefix);
        });
    }

    syncQuickDatePills(prefix);
    renderTimeSlots(prefix);
    updateBookingSummary(prefix);
}

function setQuickDate(prefix, offsetDays) {
    const dateEl = document.getElementById(`${prefix}Date`);
    if (!dateEl) return;
    dateEl.value = getDateStringWithOffset(offsetDays);
    bookingState[prefix].selectedSlot = '';
    const hiddenInput = document.getElementById(`${prefix}SelectedSlot`);
    if (hiddenInput) hiddenInput.value = '';
    syncQuickDatePills(prefix);
    renderTimeSlots(prefix);
    updateBookingSummary(prefix);
}

function syncQuickDatePills(prefix) {
    const dateEl = document.getElementById(`${prefix}Date`);
    const group = document.getElementById(`${prefix}QuickDates`);
    if (!dateEl || !group) return;

    const todayStr = getDateStringWithOffset(0);
    const tomorrowStr = getDateStringWithOffset(1);
    const val = dateEl.value;

    group.querySelectorAll('.quick-date-btn').forEach(btn => {
        const type = btn.getAttribute('data-quick');
        const active = (type === 'today' && val === todayStr) || (type === 'tomorrow' && val === tomorrowStr);
        btn.classList.toggle('bg-[#0A0A0A]', active);
        btn.classList.toggle('text-white', active);
        btn.classList.toggle('border-[#0A0A0A]', active);
        btn.classList.toggle('bg-white', !active);
        btn.classList.toggle('text-neutral-700', !active);
        btn.classList.toggle('border-neutral-300', !active);
    });
}

function syncCategoryForService(prefix, category) {
    const group = document.getElementById(`${prefix}CategoryGroup`);
    if (!group) return;
    const targetBtn = group.querySelector(`button[data-cat="${category}"]`);
    if (targetBtn) {
        selectClientCategory(prefix, category, targetBtn);
    }
}

function selectClientCategory(prefix, category, btnEl) {
    bookingState[prefix].category = category;
    const group = document.getElementById(`${prefix}CategoryGroup`);
    if (!group) return;

    group.querySelectorAll('.cat-pill').forEach(btn => {
        btn.classList.remove('bg-[#0A0A0A]', 'text-white', 'border-[#0A0A0A]');
        btn.classList.add('bg-white', 'text-[#0A0A0A]', 'border-neutral-300');
        if (prefix === 'modal') {
            btn.classList.remove('bg-white');
            btn.classList.add('bg-[#F7F7F5]');
        }
    });

    btnEl.classList.remove('bg-white', 'bg-[#F7F7F5]', 'text-[#0A0A0A]', 'border-neutral-300');
    btnEl.classList.add('bg-[#0A0A0A]', 'text-white', 'border-[#0A0A0A]');
    updateBookingSummary(prefix);
}

function renderTimeSlots(prefix) {
    const grid = document.getElementById(`${prefix}SlotGrid`);
    const dateEl = document.getElementById(`${prefix}Date`);
    const stylistEl = document.getElementById(`${prefix}Stylist`);
    const hiddenInput = document.getElementById(`${prefix}SelectedSlot`);
    const errorEl = document.getElementById(`${prefix}SlotError`);
    const badgeEl = document.getElementById(`${prefix}SlotAvailabilityBadge`);

    if (!grid || !dateEl || !stylistEl) return;

    const dateStr = dateEl.value;
    const stylistId = stylistEl.value || 'any';
    const [y, m, d] = dateStr.split('-').map(Number);
    const isSunday = new Date(y, m - 1, d).getDay() === 0;
    const occupied = getPreBookedSlots(dateStr, stylistId);

    grid.innerHTML = '';

    let openCount = 0;

    TIME_SLOTS.forEach(slot => {
        const isClosedSun = isSunday && slot.weekdayOnly;
        const isPast = isSlotInPast(dateStr, slot.hour24);
        const isBooked = occupied.has(slot.label);
        const disabled = isClosedSun || isPast || isBooked;

        if (!disabled) openCount += 1;

        const isSelected = bookingState[prefix].selectedSlot === slot.label && !disabled;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `${prefix === 'modal' ? 'modal-slot-btn' : 'slot-btn'} py-2 px-2 font-mono-num text-center`;
        btn.disabled = disabled;

        const timeSpan = document.createElement('span');
        timeSpan.className = 'text-[11px] font-bold leading-tight';
        timeSpan.textContent = slot.label;

        const statusSpan = document.createElement('span');
        statusSpan.className = 'slot-status-tag';
        if (isSelected) {
            statusSpan.textContent = 'Selected';
            statusSpan.classList.add('text-neutral-300');
        } else if (isBooked) {
            statusSpan.textContent = 'Booked';
            statusSpan.classList.add('text-neutral-400');
        } else if (isPast) {
            statusSpan.textContent = 'Passed';
            statusSpan.classList.add('text-neutral-400');
        } else if (isClosedSun) {
            statusSpan.textContent = 'Closed';
            statusSpan.classList.add('text-neutral-400');
        } else {
            statusSpan.textContent = 'Open';
            statusSpan.classList.add('text-neutral-500');
        }

        btn.appendChild(timeSpan);
        btn.appendChild(statusSpan);

        if (isSelected) {
            btn.classList.add('slot-selected');
        }

        btn.addEventListener('click', () => {
            bookingState[prefix].selectedSlot = slot.label;
            if (hiddenInput) hiddenInput.value = slot.label;
            if (errorEl) errorEl.classList.add('hidden');

            renderTimeSlots(prefix);
            updateBookingSummary(prefix);
        });

        grid.appendChild(btn);
    });

    if (badgeEl) {
        badgeEl.textContent = openCount > 0 ? `${openCount} open` : 'Full';
    }
}

function updateBookingSummary(prefix) {
    const serviceEl = document.getElementById(`${prefix}Service`);
    const stylistEl = document.getElementById(`${prefix}Stylist`);
    const dateEl = document.getElementById(`${prefix}Date`);
    const previewEl = document.getElementById(`${prefix}PricePreview`);
    const summaryEl = document.getElementById(`${prefix}BookingSummary`);

    if (!serviceEl) return;
    const svc = SERVICES.find(s => s.id === serviceEl.value) || SERVICES[0];

    if (previewEl) {
        previewEl.textContent = prefix === 'modal'
            ? `${svc.price} · ${svc.duration.replace(' Mins', 'm')}`
            : `${svc.price} · ${svc.duration}`;
    }

    if (summaryEl && dateEl && stylistEl) {
        const slot = bookingState[prefix].selectedSlot;
        const stylist = STYLISTS.find(st => st.id === stylistEl.value);
        const dateLabel = formatReadableDate(dateEl.value);
        if (slot) {
            summaryEl.textContent = `${svc.name} · ${dateLabel} at ${slot} (${stylist ? stylist.name.split(' (')[0] : 'Any Stylist'})`;
        } else {
            summaryEl.textContent = `${svc.name} · ${dateLabel} — pick a time slot above`;
        }
    }
}

function handleBookingSubmit(event, prefix) {
    event.preventDefault();

    const slot = bookingState[prefix].selectedSlot;
    const errorEl = document.getElementById(`${prefix}SlotError`);
    const slotGrid = document.getElementById(`${prefix}SlotGrid`);

    if (!slot) {
        if (errorEl) errorEl.classList.remove('hidden');
        if (slotGrid) slotGrid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
    }

    const serviceEl = document.getElementById(`${prefix}Service`);
    const stylistEl = document.getElementById(`${prefix}Stylist`);
    const dateEl = document.getElementById(`${prefix}Date`);
    const nameEl = document.getElementById(`${prefix}Name`);
    const phoneEl = document.getElementById(`${prefix}Phone`);

    const svc = SERVICES.find(s => s.id === serviceEl.value) || SERVICES[0];
    const stylist = STYLISTS.find(st => st.id === stylistEl.value) || STYLISTS[0];
    const dateStr = dateEl.value;
    const guestName = nameEl.value.trim();
    const guestPhone = phoneEl.value.trim();
    const refCode = `CB-TVM-${Math.floor(1000 + Math.random() * 9000)}`;

    saveUserBooking({
        ref: refCode,
        serviceId: svc.id,
        stylistId: stylist.id,
        date: dateStr,
        slot
    });

    // Update receipt safely using DOM nodes
    const refEl = document.getElementById(`${prefix}BookingRef`);
    const detailsEl = document.getElementById(`${prefix}ReceiptDetails`);
    if (refEl) refEl.textContent = refCode;

    if (detailsEl) {
        detailsEl.innerHTML = '';
        const rows = [
            ['Guest', `${guestName} (${bookingState[prefix].category})`],
            ['Phone', guestPhone],
            ['Service', `${svc.name} (${svc.price})`],
            ['Stylist', stylist.name],
            ['Date & Time', `${formatReadableDate(dateStr)} · ${slot}`],
            ['Branch', 'Cutting Bro, Kowdiar, Thiruvananthapuram']
        ];
        if (prefix === 'modal' && bookingState.modal.offer) {
            rows.splice(3, 0, ['Applied Offer', bookingState.modal.offer]);
        }
        rows.forEach(([label, val]) => {
            const row = document.createElement('div');
            row.className = 'flex justify-between gap-4 border-b border-neutral-200 pb-1.5 last:border-none last:pb-0';
            const lSpan = document.createElement('span');
            lSpan.className = 'text-neutral-500 shrink-0';
            lSpan.textContent = label;
            const vSpan = document.createElement('span');
            vSpan.className = 'font-bold text-[#0A0A0A] text-right';
            vSpan.textContent = val;
            row.appendChild(lSpan);
            row.appendChild(vSpan);
            detailsEl.appendChild(row);
        });
    }

    document.getElementById(`${prefix}BookingForm`).classList.add('hidden');
    document.getElementById(`${prefix}SuccessMsg`).classList.remove('hidden');

    // Sync slot occupancy across both inline and modal views
    bookingState.inline.selectedSlot = '';
    bookingState.modal.selectedSlot = '';
    const inlineHidden = document.getElementById('inlineSelectedSlot');
    const modalHidden = document.getElementById('modalSelectedSlot');
    if (inlineHidden) inlineHidden.value = '';
    if (modalHidden) modalHidden.value = '';

    renderTimeSlots('inline');
    renderTimeSlots('modal');
}

function resetBookingForm(prefix) {
    const form = document.getElementById(`${prefix}BookingForm`);
    const success = document.getElementById(`${prefix}SuccessMsg`);
    if (form) {
        form.reset();
        form.classList.remove('hidden');
    }
    if (success) success.classList.add('hidden');

    bookingState[prefix].selectedSlot = '';
    if (prefix === 'modal') {
        bookingState.modal.offer = '';
        syncOfferBanner();
    }
    const dateEl = document.getElementById(`${prefix}Date`);
    if (dateEl) dateEl.value = getDefaultDateString();

    const firstCatBtn = document.querySelector(`#${prefix}CategoryGroup button[data-cat="Unisex"]`);
    if (firstCatBtn) selectClientCategory(prefix, 'Unisex', firstCatBtn);

    syncQuickDatePills(prefix);
    renderTimeSlots(prefix);
    updateBookingSummary(prefix);
}

/* Modal Open & Close */
function openBookingModal(serviceId = '', stylistId = '') {
    const modal = document.getElementById('bookingModal');
    const form = document.getElementById('modalBookingForm');
    const success = document.getElementById('modalSuccess');
    const errorEl = document.getElementById('modalSlotError');

    if (form) form.classList.remove('hidden');
    if (success) success.classList.add('hidden');
    if (errorEl) errorEl.classList.add('hidden');

    const serviceEl = document.getElementById('modalService');
    const stylistEl = document.getElementById('modalStylist');

    if (serviceEl && serviceId) {
        const match = SERVICES.find(s => s.id === serviceId);
        if (match) {
            serviceEl.value = match.id;
            syncCategoryForService('modal', match.category);
        }
    }

    if (stylistEl && stylistId) {
        const stMatch = STYLISTS.find(st => st.id === stylistId);
        if (stMatch) stylistEl.value = stMatch.id;
    }

    syncQuickDatePills('modal');
    renderTimeSlots('modal');
    updateBookingSummary('modal');

    if (modal) {
        modal.classList.remove('hidden');
        document.body.classList.add('overflow-hidden');
    }
}

function closeBookingModal() {
    const modal = document.getElementById('bookingModal');
    if (modal) modal.classList.add('hidden');
    bookingState.modal.offer = '';
    syncOfferBanner();
    const offersModal = document.getElementById('offersModal');
    const lightboxModal = document.getElementById('lightboxModal');
    const anyOtherOpen =
        (offersModal && !offersModal.classList.contains('hidden')) ||
        (lightboxModal && !lightboxModal.classList.contains('hidden'));
    if (!anyOtherOpen) {
        document.body.classList.remove('overflow-hidden');
    }
}

/* Studio Offers Slider Dialog Controls */
let currentOfferSlide = 0;
let offersScrollRaf = null;

function updateOfferSliderUI(index) {
    const slides = document.querySelectorAll('#offersTrack .offer-slide');
    const dots = document.querySelectorAll('#offersDots .offer-dot');
    const counter = document.getElementById('offersCounter');
    const total = slides.length || 1;

    currentOfferSlide = Math.max(0, Math.min(index, total - 1));

    dots.forEach((dot, i) => {
        const active = i === currentOfferSlide;
        dot.classList.toggle('w-5', active);
        dot.classList.toggle('bg-[#0A0A0A]', active);
        dot.classList.toggle('w-1.5', !active);
        dot.classList.toggle('bg-neutral-300', !active);
    });

    if (counter) {
        const cur = String(currentOfferSlide + 1).padStart(2, '0');
        const tot = String(total).padStart(2, '0');
        counter.textContent = `${cur} / ${tot}`;
    }
}

function goToOfferSlide(index, instant = false) {
    const track = document.getElementById('offersTrack');
    const slides = document.querySelectorAll('#offersTrack .offer-slide');
    if (!track || slides.length === 0) return;

    const total = slides.length;
    const normalized = ((index % total) + total) % total;
    updateOfferSliderUI(normalized);

    track.scrollTo({
        left: normalized * track.clientWidth,
        behavior: instant ? 'auto' : 'smooth'
    });
}

function stepOfferSlide(delta) {
    goToOfferSlide(currentOfferSlide + delta);
}

function openOffersModal() {
    const modal = document.getElementById('offersModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
    requestAnimationFrame(() => goToOfferSlide(0, true));
}

function closeOffersModal() {
    const modal = document.getElementById('offersModal');
    if (!modal) return;
    modal.classList.add('hidden');
    const bookingModal = document.getElementById('bookingModal');
    const lightboxModal = document.getElementById('lightboxModal');
    const anyOtherOpen =
        (bookingModal && !bookingModal.classList.contains('hidden')) ||
        (lightboxModal && !lightboxModal.classList.contains('hidden'));
    if (!anyOtherOpen) {
        document.body.classList.remove('overflow-hidden');
    }
}

function syncOfferBanner() {
    const banner = document.getElementById('modalOfferBanner');
    const textEl = document.getElementById('modalOfferText');
    if (!banner || !textEl) return;
    if (bookingState.modal.offer) {
        textEl.textContent = `Applied: ${bookingState.modal.offer}`;
        banner.classList.remove('hidden');
    } else {
        textEl.textContent = '';
        banner.classList.add('hidden');
    }
}

function clearClaimedOffer() {
    bookingState.modal.offer = '';
    syncOfferBanner();
}

function claimOffer(serviceId = '', category = 'Unisex', offerLabel = '') {
    bookingState.modal.offer = offerLabel;
    closeOffersModal();
    openBookingModal(serviceId);
    if (category) {
        syncCategoryForService('modal', category);
    }
    syncOfferBanner();
}

/* Service Filter */
function filterServices(category, e) {
    document.querySelectorAll('.service-card').forEach(card => {
        if (category === 'all' || card.classList.contains(category)) {
            card.classList.remove('hidden');
        } else {
            card.classList.add('hidden');
        }
    });

    document.querySelectorAll('.service-filter-btn').forEach(btn => {
        btn.classList.remove('bg-[#0A0A0A]', 'text-white', 'border-[#0A0A0A]');
        btn.classList.add('bg-white', 'text-[#0A0A0A]', 'border-neutral-300');
    });

    if (e && e.currentTarget) {
        e.currentTarget.classList.remove('bg-white', 'text-[#0A0A0A]', 'border-neutral-300');
        e.currentTarget.classList.add('bg-[#0A0A0A]', 'text-white', 'border-[#0A0A0A]');
    }
}

/* Pricing Tabs */
function switchPricingTab(tabKey) {
    document.querySelectorAll('.pricing-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.pricing-tab').forEach(btn => {
        btn.classList.remove('bg-[#0A0A0A]', 'text-white', 'border-[#0A0A0A]');
        btn.classList.add('bg-white', 'text-[#0A0A0A]', 'border-neutral-300');
    });

    const target = document.getElementById(`pcontent-${tabKey}`);
    const activeBtn = document.getElementById(`ptab-${tabKey}`);
    if (target) target.classList.remove('hidden');
    if (activeBtn) {
        activeBtn.classList.remove('bg-white', 'text-[#0A0A0A]', 'border-neutral-300');
        activeBtn.classList.add('bg-[#0A0A0A]', 'text-white', 'border-[#0A0A0A]');
    }
}

/* Customer Review Filter */
function filterReviews(category, e) {
    document.querySelectorAll('.review-card').forEach(card => {
        if (category === 'all' || card.classList.contains(category)) {
            card.classList.remove('hidden');
        } else {
            card.classList.add('hidden');
        }
    });

    document.querySelectorAll('.review-filter-btn').forEach(btn => {
        btn.classList.remove('bg-white', 'text-black', 'border-white');
        btn.classList.add('bg-transparent', 'text-neutral-300', 'border-neutral-700');
    });

    if (e && e.currentTarget) {
        e.currentTarget.classList.remove('bg-transparent', 'text-neutral-300', 'border-neutral-700');
        e.currentTarget.classList.add('bg-white', 'text-black', 'border-white');
    }
}

/* Portfolio Gallery Filter */
function filterGallery(category, e) {
    document.querySelectorAll('.gallery-item').forEach(item => {
        if (category === 'all' || item.classList.contains(category)) {
            item.classList.remove('hidden');
        } else {
            item.classList.add('hidden');
        }
    });

    document.querySelectorAll('.gallery-filter-btn').forEach(btn => {
        btn.classList.remove('bg-[#0A0A0A]', 'text-white', 'border-[#0A0A0A]');
        btn.classList.add('bg-white', 'text-[#0A0A0A]', 'border-neutral-300');
    });

    if (e && e.currentTarget) {
        e.currentTarget.classList.remove('bg-white', 'text-[#0A0A0A]', 'border-neutral-300');
        e.currentTarget.classList.add('bg-[#0A0A0A]', 'text-white', 'border-[#0A0A0A]');
    }
}

/* Lightbox Controls */
function openLightbox(imgUrl, caption) {
    const modal = document.getElementById('lightboxModal');
    const img = document.getElementById('lightboxImg');
    const cap = document.getElementById('lightboxCaption');

    if (img) img.src = imgUrl;
    if (cap) cap.textContent = caption;
    if (modal) {
        modal.classList.remove('hidden');
        document.body.classList.add('overflow-hidden');
    }
}

function closeLightbox() {
    const modal = document.getElementById('lightboxModal');
    if (modal) modal.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
}

/* Init */
document.addEventListener('DOMContentLoaded', () => {
    populateBookingControls('inline');
    populateBookingControls('modal');

    // Mobile Menu Toggle
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');

    if (mobileMenuBtn && mobileMenu) {
        mobileMenuBtn.addEventListener('click', () => {
            mobileMenu.classList.toggle('hidden');
        });
        mobileMenu.querySelectorAll('a, button').forEach(el => {
            el.addEventListener('click', () => {
                mobileMenu.classList.add('hidden');
            });
        });
    }

    // Close modals on Escape key & navigate offers slider with Arrow keys
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeOffersModal();
            closeLightbox();
            closeBookingModal();
            return;
        }
        const offersEl = document.getElementById('offersModal');
        if (offersEl && !offersEl.classList.contains('hidden')) {
            if (e.key === 'ArrowRight') {
                stepOfferSlide(1);
            } else if (e.key === 'ArrowLeft') {
                stepOfferSlide(-1);
            }
        }
    });

    const offersTrack = document.getElementById('offersTrack');
    if (offersTrack) {
        offersTrack.addEventListener('scroll', () => {
            if (offersScrollRaf) cancelAnimationFrame(offersScrollRaf);
            offersScrollRaf = requestAnimationFrame(() => {
                const width = offersTrack.clientWidth;
                if (width > 0) {
                    const idx = Math.round(offersTrack.scrollLeft / width);
                    updateOfferSliderUI(idx);
                }
            });
        }, { passive: true });
    }

    window.addEventListener('resize', () => {
        const offersEl = document.getElementById('offersModal');
        if (offersEl && !offersEl.classList.contains('hidden')) {
            goToOfferSlide(currentOfferSlide, true);
        }
    });

    const offersModal = document.getElementById('offersModal');
    if (offersModal) {
        offersModal.addEventListener('click', (e) => {
            if (e.target === offersModal) closeOffersModal();
        });
    }

    const lightboxModal = document.getElementById('lightboxModal');
    if (lightboxModal) {
        lightboxModal.addEventListener('click', (e) => {
            if (e.target === lightboxModal) closeLightbox();
        });
    }

    const bookingModal = document.getElementById('bookingModal');
    if (bookingModal) {
        bookingModal.addEventListener('click', (e) => {
            if (e.target === bookingModal) closeBookingModal();
        });
    }

    // Show Studio Offers dialog on initial page load
    openOffersModal();
});

Object.assign(window, {
    filterServices,
    switchPricingTab,
    filterReviews,
    filterGallery,
    openLightbox,
    closeLightbox,
    openBookingModal,
    closeBookingModal,
    openOffersModal,
    closeOffersModal,
    goToOfferSlide,
    stepOfferSlide,
    claimOffer,
    clearClaimedOffer,
    selectClientCategory,
    setQuickDate,
    handleBookingSubmit,
    resetBookingForm
});
