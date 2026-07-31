const STORAGE_KEY = 'huixu-static-demo-state-v1';
const LLM_ENDPOINT = 'https://northgate.xiaobei.top/v1/chat/completions';
const LLM_MODEL = 'nex-agi/Nex-N2-Pro';
const LLM_KEY_STORAGE = 'huixu-northgate-llm-key-v1';
const KNOWN_SPACE_IDS = ['activity', 'room1', 'room2', '503', '504', '505', '506', 'activityRoom2'];

const PROTECTED_RULES = [
  {
    id: 'protected-lunch',
    roomId: 'activity',
    kind: 'protected_lunch',
    label: '活动室午餐',
    reason: '活动室每天 11:30-13:30 用于午餐，不允许会议预约。',
    protected: true,
  },
  {
    id: 'protected-505-tuesday',
    roomId: '505',
    kind: 'protected_weekly_closure',
    label: '505 周二关闭',
    reason: '505 每周二全天不可预约。',
    protected: true,
  },
];
const ROOM_KIND_LABEL = {
  small: '小会议室',
  standard: '标准会议室',
  multipurpose: '多功能空间',
  special: '特殊会议室',
  bundle: '组合空间',
};
const RULE_KIND_LABEL = {
  maintenance: '维护',
  event: '内部活动',
  temporary_closure: '临时停用',
  custom: '自定义',
  protected_lunch: '保护规则',
  protected_weekly_closure: '保护规则',
};
const DEFAULT_POLICIES = {
  activity: { maxAdvanceDays: 90, maxDurationMinutes: 720, approvalRequired: false, checkInRequired: false },
  room1: { maxAdvanceDays: 90, maxDurationMinutes: 720, approvalRequired: false, checkInRequired: false },
  room2: { maxAdvanceDays: 90, maxDurationMinutes: 720, approvalRequired: false, checkInRequired: false },
  '503': { maxAdvanceDays: 90, maxDurationMinutes: 720, approvalRequired: false, checkInRequired: false },
  '504': { maxAdvanceDays: 90, maxDurationMinutes: 720, approvalRequired: false, checkInRequired: false },
  '505': { maxAdvanceDays: 90, maxDurationMinutes: 720, approvalRequired: false, checkInRequired: false },
  '506': { maxAdvanceDays: 14, maxDurationMinutes: 120, approvalRequired: false, checkInRequired: false },
  activityRoom2: { maxAdvanceDays: 90, maxDurationMinutes: 720, approvalRequired: false, checkInRequired: false },
};
const INITIAL_STATE = {
  role: 'member',
  selectedDate: toISODate(new Date()),
  rooms: [
    { id: 'activity', name: '活动室', kind: 'multipurpose', location: '公共区域', capacity: 30, equipment: ['投影', '音响', '白板'], active: true, version: 1 },
    { id: 'room1', name: '会议室一', kind: 'standard', location: '5F 标准会议室区', capacity: 10, equipment: ['电视', '视频会议', '白板'], active: true, version: 1 },
    { id: 'room2', name: '会议室二', kind: 'standard', location: '5F 标准会议室区', capacity: 10, equipment: ['电视', '视频会议', '白板'], active: true, version: 1 },
    { id: '503', name: '503', kind: 'small', location: '5F 小会议室区', capacity: 4, equipment: ['电视', '白板'], active: true, version: 1 },
    { id: '504', name: '504', kind: 'small', location: '5F 小会议室区', capacity: 4, equipment: ['白板'], active: true, version: 1 },
    { id: '505', name: '505', kind: 'small', location: '5F 小会议室区', capacity: 4, equipment: ['电视'], active: true, version: 1 },
    { id: '506', name: '506', kind: 'small', location: '5F 小会议室区', capacity: 6, equipment: ['电视', '视频会议'], active: true, version: 1 },
  ],
  bundles: [
    {
      id: 'activityRoom2',
      name: '会议室一 + 会议室二',
      memberRoomIds: ['room1', 'room2'],
      kind: 'bundle',
      capacity: 20,
      equipment: ['电视', '视频会议', '白板'],
      active: true,
      version: 1,
    },
  ],
  dynamicRules: [],
  bookings: [
    {
      id: 'b-1001',
      title: '产品评审',
      purpose: '评审演示方案',
      organizerId: 'member-a',
      organizerName: '成员甲',
      attendeeCount: 6,
      startAt: addDaysToISO(new Date(), 0, '09:00'),
      endAt: addDaysToISO(new Date(), 0, '10:00'),
      status: 'confirmed',
      resourceIds: ['503'],
      targetId: '503',
      requiresCheckIn: false,
      checkedIn: false,
      version: 1,
    },
    {
      id: 'b-1002',
      title: '设计同步',
      purpose: '同步视觉方向',
      organizerId: 'member-b',
      organizerName: '成员乙',
      attendeeCount: 4,
      startAt: addDaysToISO(new Date(), 1, '14:00'),
      endAt: addDaysToISO(new Date(), 1, '15:30'),
      status: 'confirmed',
      resourceIds: ['504'],
      targetId: '504',
      requiresCheckIn: true,
      checkedIn: false,
      version: 1,
    },
  ],
  applications: [],
  waitlists: [],
  offers: [],
  audit: [
    { id: 'audit-seed', action: '演示数据已加载', entityType: 'system', entityId: 'seed', createdAt: new Date().toISOString(), actor: 'system' },
  ],
};

const state = loadState();
let currentView = 'workbench';
let scheduleView = 'day';
let activeSheet = null;
let pendingProposal = null;
let selectedSlot = null;
let timelineView = 'today';
let currentOfferTimer = null;

const el = {
  todayLabel: document.getElementById('todayLabel'),
  pageTitle: document.getElementById('pageTitle'),
  roleSwitch: document.getElementById('roleSwitch'),
  resetButton: document.getElementById('resetButton'),
  agentFab: document.getElementById('agentFab'),
  statusAvailable: document.getElementById('statusAvailable'),
  statusOccupied: document.getElementById('statusOccupied'),
  statusUpcoming: document.getElementById('statusUpcoming'),
  statusDisabled: document.getElementById('statusDisabled'),
  timeline: document.getElementById('timeline'),
  agentMessages: document.getElementById('agentMessages'),
  agentForm: document.getElementById('agentForm'),
  agentInput: document.getElementById('agentInput'),
  llmApiKey: document.getElementById('llmApiKey'),
  saveLlmKey: document.getElementById('saveLlmKey'),
  clearLlmKey: document.getElementById('clearLlmKey'),
  llmStatus: document.getElementById('llmStatus'),
  sampleButton: document.getElementById('sampleButton'),
  collapseAgent: document.getElementById('collapseAgent'),
  proposalBox: document.getElementById('proposalBox'),
  proposalSummary: document.getElementById('proposalSummary'),
  proposalDetails: document.getElementById('proposalDetails'),
  proposalReject: document.getElementById('proposalReject'),
  proposalConfirm: document.getElementById('proposalConfirm'),
  scheduleDate: document.getElementById('scheduleDate'),
  scheduleRoomFilter: document.getElementById('scheduleRoomFilter'),
  scheduleContent: document.getElementById('scheduleContent'),
  spaceCapacityFilter: document.getElementById('spaceCapacityFilter'),
  spaceEquipmentFilter: document.getElementById('spaceEquipmentFilter'),
  spaceList: document.getElementById('spaceList'),
  floorMap: document.getElementById('floorMap'),
  protectedRules: document.getElementById('protectedRules'),
  dynamicRules: document.getElementById('dynamicRules'),
  mineBookings: document.getElementById('mineBookings'),
  mineWaitlists: document.getElementById('mineWaitlists'),
  applications: document.getElementById('applications'),
  adjustmentPreview: document.getElementById('adjustmentPreview'),
  adjustmentItems: document.getElementById('adjustmentItems'),
  auditList: document.getElementById('auditList'),
  sheetBackdrop: document.getElementById('sheetBackdrop'),
  bookingSheet: document.getElementById('bookingSheet'),
  closeSheet: document.getElementById('closeSheet'),
  bookingForm: document.getElementById('bookingForm'),
  bookingId: document.getElementById('bookingId'),
  bookingRoom: document.getElementById('bookingRoom'),
  bookingDate: document.getElementById('bookingDate'),
  bookingStart: document.getElementById('bookingStart'),
  bookingEnd: document.getElementById('bookingEnd'),
  bookingTitle: document.getElementById('bookingTitle'),
  bookingAttendees: document.getElementById('bookingAttendees'),
  bookingPurpose: document.getElementById('bookingPurpose'),
  bookingPreview: document.getElementById('bookingPreview'),
  joinWaitlistButton: document.getElementById('joinWaitlistButton'),
  roomSheet: document.getElementById('roomSheet'),
  roomFormSheet: document.getElementById('roomFormSheet'),
  roomDetail: document.getElementById('roomDetail'),
  closeRoomDetail: document.querySelector('.close-room'),
  closeRoomSheet: document.querySelector('.close-room-sheet'),
  openRoomForm: document.getElementById('openRoomForm'),
  roomForm: document.getElementById('roomForm'),
  roomId: document.getElementById('roomId'),
  roomName: document.getElementById('roomName'),
  roomType: document.getElementById('roomType'),
  roomLocation: document.getElementById('roomLocation'),
  roomCapacity: document.getElementById('roomCapacity'),
  roomEquipment: document.getElementById('roomEquipment'),
  openRuleForm: document.getElementById('openRuleForm'),
  ruleSheet: document.getElementById('ruleSheet'),
  ruleForm: document.getElementById('ruleForm'),
  ruleId: document.getElementById('ruleId'),
  ruleRoom: document.getElementById('ruleRoom'),
  ruleKind: document.getElementById('ruleKind'),
  ruleDate: document.getElementById('ruleDate'),
  ruleStart: document.getElementById('ruleStart'),
  ruleEnd: document.getElementById('ruleEnd'),
  ruleReason: document.getElementById('ruleReason'),
  closeRule: document.querySelector('.close-rule'),
  openAdjustment: document.getElementById('openAdjustment'),
  confirmAdjustment: document.getElementById('confirmAdjustment'),
  toastRegion: document.getElementById('toastRegion'),
};

init();

function init() {
  el.todayLabel.textContent = formatLongDate(new Date());
  el.roleSwitch.value = state.role;
  el.scheduleDate.value = state.selectedDate;
  el.bookingDate.value = state.selectedDate;
  hydrateSelectors();
  bindEvents();
  hydrateAgent();
  render();
}

function bindEvents() {
  document.querySelectorAll('.nav-item').forEach((button) => {
    button.addEventListener('click', () => {
      const view = button.dataset.view;
      if (view === 'admin' && state.role !== 'admin') return;
      currentView = view;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  document.querySelectorAll('[data-day-view]').forEach((button) => {
    button.addEventListener('click', () => {
      const view = button.dataset.dayView;
      timelineView = view;
      if (view === 'week') {
        showToast('本周视图为简化展示：显示未来 7 天关键占用。');
      }
      renderTimeline(view);
    });
  });

  document.querySelectorAll('[data-schedule-view]').forEach((button) => {
    button.addEventListener('click', () => {
      scheduleView = button.dataset.scheduleView;
      render();
    });
  });

  el.roleSwitch.addEventListener('change', () => {
    state.role = el.roleSwitch.value;
    persist();
    render();
    showToast(state.role === 'admin' ? '已切换为管理员身份。' : '已切换为成员身份。');
  });

  el.resetButton.addEventListener('click', () => {
    if (!confirm('重置会清空当前本地演示状态，是否继续？')) return;
    const fresh = loadInitialState();
    Object.keys(state).forEach((key) => delete state[key]);
    Object.assign(state, fresh);
    state.selectedDate = el.scheduleDate.value;
    persist();
    hydrateSelectors();
    render();
    showToast('演示数据已重置。');
  });

  el.agentFab.addEventListener('click', () => {
    currentView = 'workbench';
    render();
    setTimeout(() => el.agentInput.focus(), 80);
  });

  el.agentForm.addEventListener('submit', handleAgentSubmit);
  el.saveLlmKey.addEventListener('click', saveLlmKey);
  el.clearLlmKey.addEventListener('click', clearLlmKey);
  el.llmApiKey.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      saveLlmKey();
    }
  });
  el.sampleButton.addEventListener('click', () => {
    el.agentInput.value = '下周二 10:00-11:00 找一间小会议室开项目讨论，帮我看看有哪些可以用。';
    el.agentInput.focus();
  });

  el.proposalReject.addEventListener('click', () => hideProposal());
  el.proposalConfirm.addEventListener('click', () => {
    if (!pendingProposal) return;
    const result = executeProposal(pendingProposal);
    hideProposal();
    showToast(result.message);
    addAgentMessage('assistant', result.message);
    render();
  });

  el.collapseAgent.addEventListener('click', () => {
    document.querySelector('.agent-panel').classList.toggle('collapsed');
    el.collapseAgent.textContent = document.querySelector('.agent-panel').classList.contains('collapsed') ? '展开' : '收起';
  });

  el.scheduleDate.addEventListener('change', () => {
    state.selectedDate = el.scheduleDate.value;
    persist();
    el.bookingDate.value = state.selectedDate;
    render();
  });
  el.scheduleRoomFilter.addEventListener('change', render);
  el.spaceCapacityFilter.addEventListener('input', debounce(render, 120));
  el.spaceEquipmentFilter.addEventListener('change', render);

  el.bookingForm.addEventListener('submit', handleBookingSubmit);
  el.closeSheet.addEventListener('click', closeSheets);
  el.sheetBackdrop.addEventListener('click', closeSheets);
  el.bookingRoom.addEventListener('change', updateBookingPreview);
  [el.bookingDate, el.bookingStart, el.bookingEnd, el.bookingAttendees].forEach((input) => input.addEventListener('input', updateBookingPreview));
  el.joinWaitlistButton.addEventListener('click', handleJoinWaitlistFromSheet);
  el.closeRoomDetail.addEventListener('click', closeSheets);

  el.openRuleForm.addEventListener('click', () => openRuleSheet());
  el.ruleForm.addEventListener('submit', handleRuleSubmit);
  el.closeRule.addEventListener('click', () => closeSheets());

  el.openRoomForm.addEventListener('click', () => openRoomSheet());
  el.roomForm.addEventListener('submit', handleRoomSubmit);
  el.closeRoomSheet.addEventListener('click', () => closeSheets());

  el.openAdjustment.addEventListener('click', () => {
    el.adjustmentPreview.classList.remove('hidden');
    const conflicts = state.bookings.filter((booking) => isBookableStatus(booking.status)).slice(0, 2);
    el.adjustmentItems.innerHTML = conflicts.length
      ? conflicts.map((booking) => `<li>${escapeHtml(booking.title)} · ${formatTimeRange(booking.startAt, booking.endAt)} · ${roomName(booking.targetId)}</li>`).join('')
      : '<li>当前没有可演示调整的预约。</li>';
  });
  el.confirmAdjustment.addEventListener('click', () => {
    const booking = state.bookings.find((item) => isBookableStatus(item.status));
    if (!booking) return;
    booking.status = 'displaced';
    addAudit('admin', '强制调整', 'booking', booking.id, '已移动或取消演示预约');
    el.adjustmentPreview.classList.add('hidden');
    showToast('强制调整已演示完成，资源已释放。');
    render();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeSheets();
  });
}

function render() {
  document.querySelectorAll('.view').forEach((view) => view.classList.toggle('active', view.id === currentView));
  document.querySelectorAll('.nav-item').forEach((button) => button.classList.toggle('active', button.dataset.view === currentView));
  document.querySelectorAll('.admin-only').forEach((node) => node.classList.toggle('hidden', state.role !== 'admin'));

  const pageTitles = {
    workbench: '工作台',
    schedule: '日程',
    spaces: '空间',
    rules: '规则与管理',
    mine: '我的预约与候补',
    admin: '管理',
  };
  el.pageTitle.textContent = pageTitles[currentView] || '工作台';

  renderStatusStrip();
  renderTimeline(timelineView);
  document.querySelectorAll('[data-day-view]').forEach((button) => button.classList.toggle('active', button.dataset.dayView === timelineView));
  renderSchedule();
  renderSpaces();
  renderRules();
  renderMine();
  renderAudit();
  hydrateSelectors();
}

function renderStatusStrip() {
  const now = new Date();
  const counts = { available: 0, occupied: 0, upcoming: 0, disabled: 0 };
  allSpaces().forEach((space) => {
    const info = spaceStatus(space.id, now);
    if (info.status === 'available') counts.available += 1;
    if (info.status === 'occupied') counts.occupied += 1;
    if (info.status === 'upcoming') counts.upcoming += 1;
    if (info.status === 'disabled') counts.disabled += 1;
  });
  el.statusAvailable.textContent = counts.available;
  el.statusOccupied.textContent = counts.occupied;
  el.statusUpcoming.textContent = counts.upcoming;
  el.statusDisabled.textContent = counts.disabled;
}

function renderTimeline(dayView) {
  const dates = dayView === 'week' ? nextDays(7) : [dayView === 'tomorrow' ? addDays(new Date(), 1) : new Date()];
  const roomRows = state.rooms.filter((room) => room.active);
  const bundleRows = state.bundles.filter((bundle) => bundle.active);
  const rows = [
    ...roomRows.map((room) => ({ id: room.id, name: room.name, kind: room.kind, isBundle: false })),
    ...bundleRows.map((bundle) => ({ id: bundle.id, name: bundle.name, kind: 'bundle', isBundle: true })),
  ];

  el.timeline.innerHTML = dates.map((date) => {
    const dateKey = toISODate(date);
    const dayBookings = state.bookings.filter((booking) => isBookableStatus(booking.status) && toISODate(new Date(booking.startAt)) === dateKey);
    const dayRules = state.dynamicRules.filter((rule) => toISODate(new Date(rule.startAt)) === dateKey || toISODate(new Date(rule.endAt)) === dateKey);
    return `
      <section class="timeline-day">
        <div class="timeline-day-head">
          <strong>${formatShortDate(date)}</strong>
          <span>${dayBookings.length} 个预约 · ${dayRules.length} 条动态规则</span>
        </div>
        <div class="timeline-grid">
          <div class="timeline-labels">${rows.map((row) => `<div class="timeline-row-label">${escapeHtml(row.name)}<small>${row.isBundle ? '组合空间' : ROOM_KIND_LABEL[row.kind]}</small></div>`).join('')}</div>
          <div class="timeline-lanes">
            ${rows.map((row) => timelineLaneHtml(row, dateKey)).join('')}
          </div>
        </div>
      </section>
    `;
  }).join('');

  el.timeline.querySelectorAll('[data-open-slot]').forEach((button) => {
    button.addEventListener('click', () => {
      const [date, roomId, start] = button.dataset.openSlot.split('|');
      openBookingSheet({ date, roomId, start, end: addMinutesToTime(start, 60) });
    });
  });

  el.timeline.querySelectorAll('[data-booking-id]').forEach((button) => {
    button.addEventListener('click', () => openBookingDetail(button.dataset.bookingId));
  });

  el.timeline.querySelectorAll('[data-rule-id]').forEach((button) => {
    button.addEventListener('click', () => openRuleSheet(button.dataset.ruleId));
  });
}

function timelineLaneHtml(row, dateKey) {
  const slots = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];
  const dayBookings = state.bookings.filter((booking) => isBookableStatus(booking.status) && toISODate(new Date(booking.startAt)) === dateKey && resourceTargets(booking).includes(row.id));
  const dayRules = state.dynamicRules.filter((rule) => rule.roomId === row.id && (toISODate(new Date(rule.startAt)) === dateKey || toISODate(new Date(rule.endAt)) === dateKey));
  const bookingHtml = dayBookings.map((booking) => {
    const start = localTime(booking.startAt);
    const end = localTime(booking.endAt);
    const span = Math.max(1, Math.round((minutes(end) - minutes(start)) / 60));
    const status = booking.status === 'checked_in' ? 'checked-in' : booking.status === 'upcoming' ? 'upcoming' : 'occupied';
    return `<button class="booking-block ${status}" style="grid-column: ${slotIndex(start) + 1} / span ${span}" data-booking-id="${booking.id}" title="${escapeHtml(booking.title)} ${formatTimeRange(booking.startAt, booking.endAt)}"><strong>${escapeHtml(booking.title)}</strong><span>${formatTimeRange(booking.startAt, booking.endAt)}</span></button>`;
  }).join('');
  const ruleHtml = dayRules.map((rule) => {
    const start = rule.start || '00:00';
    const end = rule.end || '23:59';
    const span = Math.max(1, Math.round((minutes(end) - minutes(start)) / 60));
    return `<button class="rule-block" style="grid-column: ${slotIndex(start) + 1} / span ${span}" data-rule-id="${rule.id}" title="${escapeHtml(rule.reason)}"><span>${escapeHtml(RULE_KIND_LABEL[rule.kind] || rule.kind)}</span></button>`;
  }).join('');
  const emptySlots = slots.map((start) => {
    const end = addMinutesToTime(start, 60);
    const blocked = hasBlockingRule(row.id, makeDateTime(dateKey, start), makeDateTime(dateKey, end), true);
    const className = blocked ? 'slot-blocked' : '';
    return `<button class="timeline-slot ${className}" data-open-slot="${dateKey}|${row.id}|${start}" aria-label="预约 ${escapeHtml(row.name)} ${dateKey} ${start} 到 ${end}"></button>`;
  }).join('');
  return `<div class="timeline-lane">${emptySlots}${bookingHtml}${ruleHtml}</div>`;
}

function renderSchedule() {
  const selectedRoom = el.scheduleRoomFilter.value || 'all';
  el.scheduleRoomFilter.innerHTML = `<option value="all">全部空间</option>${allSpaces().map((space) => `<option value="${space.id}">${escapeHtml(space.name)}</option>`).join('')}`;
  el.scheduleRoomFilter.value = allSpaces().some((space) => space.id === selectedRoom) ? selectedRoom : 'all';
  if (scheduleView === 'matrix') {
    el.scheduleContent.innerHTML = availabilityMatrixHtml(selectedRoom);
    return;
  }
  const dates = scheduleView === 'week' ? nextDays(7) : [new Date(el.scheduleDate.value || toISODate(new Date()))];
  el.scheduleContent.innerHTML = dates.map((date) => {
    const dateKey = toISODate(date);
    const spaces = allSpaces().filter((space) => selectedRoom === 'all' || space.id === selectedRoom);
    return `<section class="schedule-day"><h3>${formatLongDate(date)}</h3>${spaces.map((space) => scheduleSpaceHtml(space, dateKey)).join('')}</section>`;
  }).join('');
  el.scheduleContent.querySelectorAll('[data-open-slot]').forEach((button) => {
    const [date, roomId, start] = button.dataset.openSlot.split('|');
    button.addEventListener('click', () => openBookingSheet({ date, roomId, start, end: addMinutesToTime(start, 60) }));
  });
  el.scheduleContent.querySelectorAll('[data-booking-id]').forEach((button) => {
    button.addEventListener('click', () => openBookingDetail(button.dataset.bookingId));
  });
  el.scheduleContent.querySelectorAll('[data-rule-id]').forEach((button) => {
    button.addEventListener('click', () => openRuleSheet(button.dataset.ruleId));
  });
}

function scheduleSpaceHtml(space, dateKey) {
  const slots = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];
  const bookings = state.bookings.filter((booking) => isBookableStatus(booking.status) && toISODate(new Date(booking.startAt)) === dateKey && resourceTargets(booking).includes(space.id));
  const rules = state.dynamicRules.filter((rule) => rule.roomId === space.id && (toISODate(new Date(rule.startAt)) === dateKey || toISODate(new Date(rule.endAt)) === dateKey));
  return `<div class="schedule-space">
    <div class="schedule-space-head"><strong>${escapeHtml(space.name)}</strong><span>${space.statusLabel}</span></div>
    <div class="schedule-slots">${slots.map((start) => {
      const end = addMinutesToTime(start, 60);
      const booking = bookings.find((item) => localTime(item.startAt) <= start && localTime(item.endAt) > start);
      const rule = rules.find((item) => localTime(item.start) <= start && localTime(item.end) > start);
      if (booking) return `<button class="schedule-block occupied" data-booking-id="${booking.id}">${escapeHtml(booking.title)}<span>${formatTimeRange(booking.startAt, booking.endAt)}</span></button>`;
      if (rule) return `<button class="schedule-block rule" data-rule-id="${rule.id}">${escapeHtml(rule.reason)}<span>${rule.start}-${rule.end}</span></button>`;
      return `<button class="schedule-block empty" data-open-slot="${dateKey}|${space.id}|${start}">可预约</button>`;
    }).join('')}</div>
  </div>`;
}

function availabilityMatrixHtml(selectedRoom) {
  const targetDate = new Date(el.scheduleDate.value || toISODate(new Date()));
  const spaces = allSpaces().filter((space) => selectedRoom === 'all' || space.id === selectedRoom);
  const slots = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
  return `<div class="matrix-table">
    <div class="matrix-head"><span>空间</span>${slots.map((slot) => `<span>${slot}</span>`).join('')}</div>
    ${spaces.map((space) => `<div class="matrix-row"><strong>${escapeHtml(space.name)}</strong>${slots.map((slot) => {
      const start = makeDateTime(toISODate(targetDate), slot);
      const end = makeDateTime(toISODate(targetDate), addMinutesToTime(slot, 60));
      const result = evaluateSpace(space.id, start, end, true, 1);
      return `<button class="matrix-cell ${result.available ? 'available' : 'blocked'}" data-open-slot="${toISODate(targetDate)}|${space.id}|${slot}" title="${escapeHtml(result.reason || '可预约')}">${result.available ? '可订' : '不可订'}</button>`;
    }).join('')}</div>`).join('')}
  </div>`;
}

function renderSpaces() {
  const minCapacity = Number(el.spaceCapacityFilter.value || 1);
  const equipment = el.spaceEquipmentFilter.value;
  const spaces = allSpaces().filter((space) => space.capacity >= minCapacity && (equipment === 'all' || space.equipment.includes(equipment)));
  el.spaceList.innerHTML = spaces.map((space) => {
    const status = spaceStatus(space.id, new Date());
    return `<article class="space-card ${status.status}">
      <div class="space-card-main">
        <div class="status-pill ${status.status}">${status.label}</div>
        <h3>${escapeHtml(space.name)}</h3>
        <p>${escapeHtml(space.location)} · ${ROOM_KIND_LABEL[space.kind] || '空间'}</p>
      </div>
      <div class="space-meta">
        <span>${space.capacity} 人</span>
        <span>${space.equipment.join(' / ') || '无设备'}</span>
        <span>下一可用：${escapeHtml(status.nextAvailable)}</span>
      </div>
      <div class="space-actions">
        <button class="text-button" data-open-room="${space.id}" type="button">详情</button>
        ${state.role === 'admin' ? `<button class="text-button" data-edit-room="${space.id}" type="button">修改</button>` : ''}
      </div>
    </article>`;
  }).join('');
  el.floorMap.innerHTML = floorMapHtml();

  el.spaceList.querySelectorAll('[data-open-room]').forEach((button) => button.addEventListener('click', () => openRoomDetail(button.dataset.openRoom)));
  el.spaceList.querySelectorAll('[data-edit-room]').forEach((button) => button.addEventListener('click', () => openRoomSheet(button.dataset.editRoom)));
}

function floorMapHtml() {
  const now = new Date();
  const get = (id) => {
    const info = spaceStatus(id, now);
    return `<g class="map-room ${info.status}" tabindex="0" data-map-room="${id}" role="button" aria-label="${escapeHtml(info.label)} ${escapeHtml(roomName(id))}">
      <rect x="${x(id)}" y="${y(id)}" width="${w(id)}" height="${h(id)}" rx="8"></rect>
      <text x="${x(id) + w(id) / 2}" y="${y(id) + h(id) / 2 - 4}">${escapeHtml(roomName(id))}</text>
      <text x="${x(id) + w(id) / 2}" y="${y(id) + h(id) / 2 + 16}">${escapeHtml(info.label)}</text>
    </g>`;
  };
  return `<div class="map-title">空间示意图 <span>非真实施工图</span></div>
    <svg viewBox="0 0 720 420" role="img" aria-label="会序空间平面示意图">
      <rect class="map-zone" x="32" y="32" width="260" height="120" rx="12"></rect>
      <text x="162" y="72">公共区域</text>
      ${get('activity')}
      <rect class="map-zone" x="32" y="190" width="260" height="170" rx="12"></rect>
      <text x="162" y="230">标准会议室区</text>
      ${get('room1')}
      ${get('room2')}
      <rect class="map-zone" x="340" y="32" width="348" height="328" rx="12"></rect>
      <text x="514" y="72">5F 小会议室区</text>
      ${get('503')}${get('504')}${get('505')}${get('506')}
      <path class="bundle-link" d="M172 248 L304 248"></path>
      <text x="214" y="238">组合预约</text>
    </svg>`;
}

function renderRules() {
  el.protectedRules.innerHTML = PROTECTED_RULES.map((rule) => `<article class="rule-card protected"><div class="rule-lock">🔒</div><div><h3>${rule.label}</h3><p>${rule.reason}</p></div></article>`).join('');
  el.dynamicRules.innerHTML = state.dynamicRules.length
    ? state.dynamicRules.slice().sort((a, b) => b.version - a.version).map((rule) => `<article class="rule-card dynamic">
        <div><h3>${escapeHtml(rule.reason)}</h3><p>${escapeHtml(roomName(rule.roomId))} · ${RULE_KIND_LABEL[rule.kind] || rule.kind} · ${rule.start}-${rule.end} · 版本 ${rule.version}</p></div>
        <div class="rule-actions">
          <button class="text-button" data-edit-rule="${rule.id}" type="button">修改</button>
          <button class="danger-button" data-delete-rule="${rule.id}" type="button">删除</button>
        </div>
      </article>`).join('')
    : '<p class="empty-state">暂无动态规则。管理员可新增维护、活动或临时停用规则。</p>';

  el.dynamicRules.querySelectorAll('[data-edit-rule]').forEach((button) => button.addEventListener('click', () => openRuleSheet(button.dataset.editRule)));
  el.dynamicRules.querySelectorAll('[data-delete-rule]').forEach((button) => button.addEventListener('click', () => {
    const rule = state.dynamicRules.find((item) => item.id === button.dataset.deleteRule);
    if (!rule || !confirm(`删除动态规则「${rule.reason}」？`)) return;
    state.dynamicRules = state.dynamicRules.filter((item) => item.id !== rule.id);
    addAudit(state.role, '删除动态规则', 'rule', rule.id);
    persist();
    render();
    showToast('动态规则已删除，日历与平面图已刷新。');
  }));
}

function renderMine() {
  const actorId = state.role === 'admin' ? 'member-a' : 'member-a';
  const actorName = state.role === 'admin' ? '成员甲' : '成员甲';
  const mineBookings = state.bookings.filter((booking) => booking.organizerId === actorId || state.role === 'admin').slice().sort((a, b) => a.startAt.localeCompare(b.startAt));
  el.mineBookings.innerHTML = mineBookings.length ? mineBookings.map((booking) => `<article class="booking-card">
    <div><h3>${escapeHtml(booking.title)}</h3><p>${escapeHtml(roomName(booking.targetId))} · ${formatDateTimeRange(booking.startAt, booking.endAt)}</p><span class="status-pill ${booking.status}">${statusLabel(booking.status)}</span></div>
    <div class="booking-actions">
      <button class="text-button" data-booking-detail="${booking.id}" type="button">详情</button>
      ${state.role === 'admin' || booking.organizerId === actorId ? `<button class="danger-button" data-cancel-booking="${booking.id}" type="button">取消</button>` : ''}
      ${booking.requiresCheckIn && isBookableStatus(booking.status) ? `<button class="primary-button" data-checkin-booking="${booking.id}" type="button">签到</button>` : ''}
    </div>
  </article>`).join('') : '<p class="empty-state">暂无预约。</p>';

  const waitlists = state.waitlists.filter((entry) => entry.actorId === actorId || state.role === 'admin').slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  el.mineWaitlists.innerHTML = waitlists.length ? waitlists.map((entry) => {
    const offer = state.offers.find((item) => item.entryId === entry.id && item.status === 'active');
    return `<article class="booking-card">
      <div><h3>${escapeHtml(roomName(entry.targetId))}</h3><p>${formatDateTimeRange(entry.startAt, entry.endAt)} · 队列 ${queuePosition(entry)}${offer ? ` · offer 剩余 ${offerLabel(offer)}` : ''}</p><span class="status-pill ${entry.status}">${entry.status}</span></div>
      <div class="booking-actions">
        <button class="danger-button" data-cancel-waitlist="${entry.id}" type="button">退出</button>
        ${offer ? `<button class="primary-button" data-accept-offer="${offer.id}" type="button">接受 offer</button>` : ''}
      </div>
    </article>`;
  }).join('') : '<p class="empty-state">暂无候补。</p>';

  el.applications.innerHTML = state.applications.length ? state.applications.map((app) => `<article class="booking-card">
    <div><h3>${escapeHtml(app.title)}</h3><p>${escapeHtml(roomName(app.targetId))} · ${formatDateTimeRange(app.startAt, app.endAt)} · ${escapeHtml(app.purpose)}</p><span class="status-pill ${app.status}">${app.status}</span></div>
    <div class="booking-actions">
      <button class="primary-button" data-review-app="${app.id}|approve" type="button">批准</button>
      <button class="danger-button" data-review-app="${app.id}|reject" type="button">拒绝</button>
    </div>
  </article>`).join('') : '<p class="empty-state">暂无待审批申请。</p>';

  el.mineBookings.querySelectorAll('[data-cancel-booking]').forEach((button) => button.addEventListener('click', () => cancelBooking(button.dataset.cancelBooking)));
  el.mineBookings.querySelectorAll('[data-checkin-booking]').forEach((button) => button.addEventListener('click', () => checkIn(button.dataset.checkinBooking)));
  el.mineBookings.querySelectorAll('[data-booking-detail]').forEach((button) => button.addEventListener('click', () => openBookingDetail(button.dataset.bookingDetail)));
  el.mineWaitlists.querySelectorAll('[data-cancel-waitlist]').forEach((button) => button.addEventListener('click', () => cancelWaitlist(button.dataset.cancelWaitlist)));
  el.mineWaitlists.querySelectorAll('[data-accept-offer]').forEach((button) => button.addEventListener('click', () => acceptOffer(button.dataset.acceptOffer)));
  el.applications.querySelectorAll('[data-review-app]').forEach((button) => button.addEventListener('click', () => reviewApplication(button.dataset.reviewApp)));
}

function renderAudit() {
  el.auditList.innerHTML = state.audit.slice(-18).reverse().map((event) => `<article class="audit-item"><strong>${escapeHtml(event.action)}</strong><span>${escapeHtml(event.entityType)} · ${escapeHtml(event.entityId)}</span><time>${formatDateTime(new Date(event.createdAt))}</time></article>`).join('');
}

async function handleAgentSubmit(event) {
  event.preventDefault();
  const text = el.agentInput.value.trim();
  if (!text) return;
  addAgentMessage('user', text);
  el.agentInput.value = '';

  let parsed = null;
  if (getStoredLlmKey()) {
    addAgentMessage('assistant', '正在调用 Nex-N2-Pro 解析意图、空间和策略…');
    try {
      parsed = await callNorthGateLLM(text);
      if (parsed) {
        addAgentMessage('assistant', `Nex-N2-Pro 解析结果：${agentResultLabel(parsed)}。`);
      }
    } catch (error) {
      addAgentMessage('assistant', `真实 LLM 暂时不可用，已切回本地解析：${error.message}`);
    }
  } else {
    addAgentMessage('assistant', '未配置 NorthGate API Key，先用本地解析演示；粘贴并保存 API Key 后会调用 Nex-N2-Pro。');
  }

  parsed = parsed || parseAgentText(text);
  handleParsedAgentResult(parsed, text);
}

function handleParsedAgentResult(parsed, text) {
  const lower = text.toLowerCase();
  if (parsed.kind === 'availability') {
    const spaces = lower.includes('小会议') ? allSpaces().filter((space) => space.kind === 'small')
      : lower.includes('活动') ? allSpaces().filter((space) => space.kind === 'public')
      : lower.includes('标准') ? allSpaces().filter((space) => space.kind === 'standard')
      : allSpaces();
    const results = spaces.map((space) => evaluateSpace(space.id, parsed.start, parsed.end, false, parsed.attendees));
    const available = results.filter((item) => item.available);
    const blocked = results.filter((item) => !item.available);
    addAgentMessage('assistant', `查询结果：${available.length ? available.map((item) => {
      const space = allSpaces().find((spaceItem) => spaceItem.name === item.spaceName);
      return `${item.spaceName}（${space?.capacity || '?'}人）`;
    }).join('、') + ' 可用。' : '当前没有完全可用空间。'}${blocked.length ? ` 不可用原因：${blocked.slice(0, 3).map((item) => `${item.spaceName}：${item.reason}`).join('；')}` : ''}`);
    return;
  }

  if (parsed.kind === 'booking') {
    const room = allSpaces().find((space) => space.id === parsed.roomId) || allSpaces()[0];
    const start = parsed.start;
    const end = parsed.end;
    const proposal = buildBookingProposal({ roomId: room.id, date: toISODate(new Date(start)), startTime: localTime(start), endTime: localTime(end), title: parsed.title, attendees: parsed.attendees, purpose: parsed.purpose });
    showProposal(proposal);
    return;
  }

  if (parsed.kind === 'rule') {
    const proposal = buildRuleProposal(parsed);
    showProposal(proposal);
    return;
  }

  if (parsed.kind === 'policy') {
    const proposal = buildPolicyProposal(parsed);
    showProposal(proposal);
    return;
  }

  if (parsed.kind === 'bundle') {
    const proposal = buildBookingProposal({ roomId: 'activityRoom2', date: toISODate(new Date(parsed.start)), startTime: localTime(parsed.start), endTime: localTime(parsed.end), title: '大会议', attendees: 20, purpose: '组合空间会议' });
    showProposal(proposal);
    return;
  }

  addAgentMessage('assistant', '我可以演示查询、预约、动态规则、策略配置和组合空间。请继续输入更具体的时间、房间或规则。');
}

function agentResultLabel(parsed) {
  if (parsed.kind === 'booking') return `预约 ${roomName(parsed.roomId)} ${formatTimeRange(parsed.start, parsed.end)}`;
  if (parsed.kind === 'rule') return `修改 ${roomName(parsed.roomId)} 的${parsed.reason || '规则'}`;
  if (parsed.kind === 'policy') return `调整 ${roomName(parsed.roomId)} 的预订策略`;
  if (parsed.kind === 'bundle') return `组合空间预约 ${formatTimeRange(parsed.start, parsed.end)}`;
  if (parsed.kind === 'availability') return `查询 ${formatTimeRange(parsed.start, parsed.end)} 可用空间`;
  return parsed.kind;
}

function callNorthGateLLM(text) {
  const apiKey = getStoredLlmKey();
  if (!apiKey) return Promise.resolve(null);
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  const payload = {
    model: LLM_MODEL,
    temperature: 0.1,
    max_tokens: 520,
    messages: [
      { role: 'system', content: `你是会序（RFC-0001 产品演示）的 Agent。只返回一个 JSON 对象，不要 Markdown。JSON 字段：intent（availability/booking/rule/policy/bundle/chat）、roomId、date（YYYY-MM-DD）、startTime（HH:mm）、endTime（HH:mm）、title、attendees、reason、kindType、maxAdvanceDays、maxDurationMinutes、approvalRequired、checkInRequired。若用户没有明确指定房间，roomId 用 null；若是组合空间，roomId 用 activityRoom2。` },
      { role: 'user', content: buildLLMContext(text) },
    ],
  };
  return fetch(LLM_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(payload),
    signal: controller.signal,
  }).then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }).then((json) => {
    const message = json.choices?.[0]?.message || {};
    const content = message.content || message.reasoning_content || '';
    const parsed = parseJsonFromText(content);
    return normalizeLLMAgentResult(parsed, text);
  }).finally(() => window.clearTimeout(timeout));
}

function buildLLMContext(text) {
  const selectedDate = el.scheduleDate.value || toISODate(new Date());
  const spaces = allSpaces().map((space) => `${space.id}:${space.name}:${space.kind}:${space.capacity}人:${space.memberRoomIds?.join('+') || space.id}`).join('；');
  const protectedRules = PROTECTED_RULES.map((rule) => `${rule.label}：${rule.roomId} ${rule.reason}`).join('；');
  const bookings = state.bookings.filter((booking) => isBookableStatus(booking.status)).map((booking) => `${booking.title} @ ${roomName(booking.targetId)} ${formatDateTimeRange(booking.startAt, booking.endAt)}`).join('；') || '暂无';
  const dynamicRules = state.dynamicRules.map((rule) => `${rule.reason} @ ${roomName(rule.roomId)} ${rule.start}-${rule.end}`).join('；') || '暂无';
  return `当前日期：${formatLongDate(new Date())}；当前演示日期：${selectedDate}。\n可用空间：${spaces}。\n保护规则：${protectedRules}。\n当前预约：${bookings}。\n动态规则：${dynamicRules}。\n用户输入：${text}`;
}

function parseJsonFromText(text) {
  const trimmed = String(text || '').trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizeLLMAgentResult(raw, text) {
  if (!raw || typeof raw !== 'object') return null;
  const intent = String(raw.intent || raw.kind || '').toLowerCase();
  if (intent === 'chat') return null;
  if (intent === 'availability' || intent === 'query') {
    const { start, end } = parseDatesFromLLM(raw, text);
    return { kind: 'availability', start, end, attendees: Number(raw.attendees || 4) };
  }
  if (intent === 'booking' || intent === 'book' || intent === 'reserve' || intent === 'reservation' || intent === 'appointment') {
    const { start, end } = parseDatesFromLLM(raw, text);
    const roomId = normalizeRoomId(raw.roomId, text);
    return { kind: 'booking', roomId, start, end, title: raw.title || '项目讨论', attendees: Number(raw.attendees || 4), purpose: raw.purpose || raw.reason || 'Agent 演示预约' };
  }
  if (intent === 'rule' || intent === 'maintenance' || intent === 'event' || intent === 'closure') {
    const { start, end } = parseDatesFromLLM(raw, text);
    return { kind: 'rule', roomId: normalizeRoomId(raw.roomId, text), kindType: raw.kindType || 'maintenance', date: toISODate(start), start: localTime(start), end: localTime(end), reason: raw.reason || '临时停用' };
  }
  if (intent === 'policy') {
    return { kind: 'policy', roomId: normalizeRoomId(raw.roomId, text), maxAdvanceDays: Number(raw.maxAdvanceDays || 14), maxDurationMinutes: Number(raw.maxDurationMinutes || 120), approvalRequired: Boolean(raw.approvalRequired), checkInRequired: Boolean(raw.checkInRequired) };
  }
  if (intent === 'bundle' || intent === 'combined') {
    const { start, end } = parseDatesFromLLM(raw, text);
    return { kind: 'bundle', start, end };
  }
  return null;
}

function parseDatesFromLLM(raw, text) {
  const date = parseRelativeDate(text) || new Date(raw.date || el.scheduleDate.value || toISODate(new Date()));
  const dateKey = toISODate(date);
  const start = makeDateTime(dateKey, normalizeTime(raw.startTime || '10:00'));
  const end = makeDateTime(dateKey, normalizeTime(raw.endTime || '11:00'));
  return { start, end };
}

function normalizeRoomId(roomId, text) {
  const raw = String(roomId || '');
  if (KNOWN_SPACE_IDS.includes(raw)) return raw;
  const matched = KNOWN_SPACE_IDS.find((id) => text.includes(id));
  return matched || (text.includes('会议室一') && text.includes('会议室二') ? 'activityRoom2' : '503');
}

function getStoredLlmKey() {
  return localStorage.getItem(LLM_KEY_STORAGE) || '';
}

function saveLlmKey() {
  const key = el.llmApiKey.value.trim();
  if (!key) {
    showToast('请先粘贴 NorthGate API Key。');
    return;
  }
  localStorage.setItem(LLM_KEY_STORAGE, key);
  el.llmApiKey.value = '';
  updateLlmStatus('已保存，仅保存在本机浏览器', 'ready');
  showToast('NorthGate API Key 已保存，Agent 将调用 Nex-N2-Pro。');
}

function clearLlmKey() {
  localStorage.removeItem(LLM_KEY_STORAGE);
  el.llmApiKey.value = '';
  updateLlmStatus('未配置，使用本地解析', 'idle');
  showToast('已清除本机保存的 API Key。');
}

function updateLlmStatus(text, mode = 'idle') {
  el.llmStatus.textContent = text;
  el.llmStatus.dataset.status = mode;
}

function parseAgentText(text) {
  const lower = text.toLowerCase();
  const date = parseRelativeDate(text) || new Date(el.scheduleDate.value || toISODate(new Date()));
  const dateKey = toISODate(date);
  const timeMatch = text.match(/(\d{1,2})[:：](\d{2})\s*[-—到至]\s*(\d{1,2})[:：](\d{2})/);
  const start = timeMatch ? makeDateTime(dateKey, normalizeTime(`${timeMatch[1]}:${timeMatch[2]}`)) : makeDateTime(dateKey, '10:00');
  const end = timeMatch ? makeDateTime(dateKey, normalizeTime(`${timeMatch[3]}:${timeMatch[4]}`)) : makeDateTime(dateKey, '11:00');
  const room = ['活动室', 'activity'].some((token) => text.includes(token)) ? 'activity'
    : ['会议室一', 'room1'].some((token) => text.includes(token)) ? 'room1'
    : ['会议室二', 'room2'].some((token) => text.includes(token)) ? 'room2'
    : ['503'].some((token) => text.includes(token)) ? '503'
    : ['504'].some((token) => text.includes(token)) ? '504'
    : ['505'].some((token) => text.includes(token)) ? '505'
    : ['506'].some((token) => text.includes(token)) ? '506'
    : allSpaces().find((space) => space.kind === 'small')?.id || '503';
  const attendees = Number(text.match(/(\d+)\s*人/)?.[1] || 4);

  if (lower.includes('维修') || lower.includes('停用') || lower.includes('活动')) {
    const reason = lower.includes('维修') ? '临时维修' : lower.includes('活动') ? '内部活动' : '临时停用';
    const allDay = lower.includes('全天') || lower.includes('全天不能') || lower.includes('全天停用');
    return { kind: 'rule', roomId: room, kindType: reason === '内部活动' ? 'event' : 'maintenance', date: dateKey, start: allDay ? '00:00' : '13:00', end: allDay ? '23:59' : '18:00', reason };
  }

  if (lower.includes('最多提前') || lower.includes('单次') || lower.includes('审批') || lower.includes('签到')) {
    return { kind: 'policy', roomId: room, maxAdvanceDays: Number(text.match(/(\d+)\s*天/)?.[1] || 14), maxDurationMinutes: Number(text.match(/(\d+)\s*小时/.exec(text)?.[1] || 2) * 60), approvalRequired: lower.includes('审批'), checkInRequired: lower.includes('签到') };
  }

  if (lower.includes('合并') || lower.includes('组合') || lower.includes('大会议')) {
    return { kind: 'bundle', start, end };
  }

  if (lower.includes('约') || lower.includes('订') || lower.includes('预约') || lower.includes('开')) {
    return { kind: 'booking', roomId: room, start, end, title: text.match(/《([^》]+)》/)?.[1] || '项目讨论', attendees, purpose: 'Agent 演示预约' };
  }

  return { kind: 'availability', start, end };
}

function buildBookingProposal({ roomId, date, startTime, endTime, title, attendees, purpose }) {
  const start = makeDateTime(date, startTime);
  const end = makeDateTime(date, endTime);
  const target = allSpaces().find((space) => space.id === roomId);
  const evaluation = evaluateSpace(roomId, start, end, false, attendees);
  const requiresApproval = evaluation.available && target && DEFAULT_POLICIES[roomId]?.approvalRequired && !evaluation.blockedByRule;
  const details = [
    `空间：${target ? target.name : roomName(roomId)}`,
    `时段：${formatDateTimeRange(start, end)}`,
    `标题：${title}`,
    `人数：${attendees}`,
    `资源：${resourceTargets({ targetId: roomId, resourceIds: target?.memberRoomIds || [roomId] }).map(roomName).join('、')}`,
  ];
  if (evaluation.available && !requiresApproval) {
    return {
      kind: 'create-booking',
      summary: `确认预约 ${target ? target.name : roomName(roomId)}：${formatTimeRange(start, end)}`,
      details,
      payload: { roomId, date, startTime, endTime, title, attendees, purpose },
      blockingIssues: [],
    };
  }
  if (requiresApproval) {
    return {
      kind: 'create-application',
      summary: `提交特殊空间预约申请：${target ? target.name : roomName(roomId)}`,
      details: [...details, '说明：审批通过后才会创建正式预约并锁定资源。'],
      payload: { roomId, date, startTime, endTime, title, attendees, purpose },
      blockingIssues: [],
    };
  }
  return {
    kind: 'booking-conflict',
    summary: `无法预约：${evaluation.reason || '该时段不可用'}`,
    details: [...details, `原因：${evaluation.reason || '命中规则或开放时段限制'}`],
    payload: { roomId, date, startTime, endTime, title, attendees, purpose },
    blockingIssues: [evaluation.reason || '该时段不可用'],
  };
}

function buildRuleProposal(parsed) {
  const start = makeDateTime(parsed.date, parsed.start);
  const end = makeDateTime(parsed.date, parsed.end);
  return {
    kind: 'upsert-rule',
    summary: `确认${parsed.reason ? `新增/修改「${parsed.reason}」` : '保存动态规则'}`,
    details: [
      `目标：${roomName(parsed.roomId)}`,
      `类型：${RULE_KIND_LABEL[parsed.kindType] || parsed.kindType}`,
      `时段：${formatDateTimeRange(start, end)}`,
      `原因：${parsed.reason}`,
    ],
    payload: parsed,
    blockingIssues: [],
  };
}

function buildPolicyProposal(parsed) {
  const policy = DEFAULT_POLICIES[parsed.roomId] || {};
  return {
    kind: 'update-policy',
    summary: `确认修改 ${roomName(parsed.roomId)} 的预订策略`,
    details: [
      `最多提前：${parsed.maxAdvanceDays} 天`,
      `单次最长：${parsed.maxDurationMinutes / 60} 小时`,
      `需要审批：${parsed.approvalRequired ? '是' : '否'}`,
      `需要签到：${parsed.checkInRequired ? '是' : '否'}`,
      `旧策略：提前 ${policy.maxAdvanceDays || 90} 天、最长 ${policy.maxDurationMinutes || 720} 分钟`,
    ],
    payload: parsed,
    blockingIssues: [],
  };
}

function showProposal(proposal) {
  pendingProposal = proposal;
  el.proposalSummary.textContent = proposal.summary;
  el.proposalDetails.innerHTML = proposal.details.map((detail) => `<li>${escapeHtml(detail)}</li>`).join('') + (proposal.blockingIssues?.length ? `<li class="danger-text">阻断：${escapeHtml(proposal.blockingIssues.join('；'))}</li>` : '');
  el.proposalConfirm.disabled = proposal.blockingIssues?.length > 0;
  el.proposalBox.classList.remove('hidden');
}

function hideProposal() {
  pendingProposal = null;
  el.proposalBox.classList.add('hidden');
}

function executeProposal(proposal) {
  if (proposal.kind === 'create-booking') {
    const { roomId, date, startTime, endTime, title, attendees, purpose } = proposal.payload;
    const start = makeDateTime(date, startTime);
    const end = makeDateTime(date, endTime);
    const evaluation = evaluateSpace(roomId, start, end, false, attendees);
    if (!evaluation.available) {
      return { ok: false, message: `预约失败：${evaluation.reason || '该时段不可用'}` };
    }
    const booking = {
      id: `b-${Date.now()}`,
      title,
      purpose,
      organizerId: state.role === 'admin' ? 'admin' : 'member-a',
      organizerName: state.role === 'admin' ? '管理员' : '成员甲',
      attendeeCount: attendees,
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      status: 'confirmed',
      resourceIds: resourceTargets({ targetId: roomId, resourceIds: allSpaces().find((space) => space.id === roomId)?.memberRoomIds || [roomId] }),
      targetId: roomId,
      requiresCheckIn: Boolean(DEFAULT_POLICIES[roomId]?.checkInRequired),
      checkedIn: false,
      version: 1,
    };
    state.bookings.push(booking);
    addAudit(state.role, '创建预约', 'booking', booking.id);
    return { ok: true, message: `预约已确认：${roomName(roomId)} ${formatTimeRange(start, end)}。日历、空间和平面图已刷新。` };
  }

  if (proposal.kind === 'create-application') {
    const { roomId, date, startTime, endTime, title, attendees, purpose } = proposal.payload;
    const application = {
      id: `app-${Date.now()}`,
      title,
      purpose,
      requesterId: 'member-a',
      requesterName: '成员甲',
      targetId: roomId,
      attendeeCount: attendees,
      startAt: makeDateTime(date, startTime).toISOString(),
      endAt: makeDateTime(date, endTime).toISOString(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    state.applications.push(application);
    addAudit(state.role, '提交审批申请', 'application', application.id);
    return { ok: true, message: '审批申请已提交：待审批不代表预订成功，管理员批准时会重新校验冲突。' };
  }

  if (proposal.kind === 'upsert-rule') {
    const { roomId, kindType, date, start, end, reason } = proposal.payload;
    const existing = state.dynamicRules.find((rule) => rule.roomId === roomId && rule.reason === reason && toISODate(new Date(rule.startAt)) === date);
    if (existing) {
      existing.kind = kindType;
      existing.start = start;
      existing.end = end;
      existing.reason = reason;
      existing.version += 1;
      addAudit(state.role, '修改动态规则', 'rule', existing.id, `版本 ${existing.version}`);
      return { ok: true, message: `动态规则已更新为 ${start}-${end}，同一 ruleId 版本已增加。` };
    }
    const rule = {
      id: `rule-${Date.now()}`,
      roomId,
      kind: kindType,
      date,
      start,
      end,
      startAt: makeDateTime(date, start).toISOString(),
      endAt: makeDateTime(date, end).toISOString(),
      reason,
      version: 1,
    };
    state.dynamicRules.push(rule);
    addAudit(state.role, '创建动态规则', 'rule', rule.id);
    return { ok: true, message: '动态规则已创建，日历、空间详情和平面图已同步刷新。' };
  }

  if (proposal.kind === 'update-policy') {
    const { roomId, maxAdvanceDays, maxDurationMinutes, approvalRequired, checkInRequired } = proposal.payload;
    DEFAULT_POLICIES[roomId] = { maxAdvanceDays, maxDurationMinutes, approvalRequired, checkInRequired };
    addAudit(state.role, '修改预订策略', 'policy', roomId);
    return { ok: true, message: `已修改 ${roomName(roomId)} 的预订策略；越界请求会被拒绝并解释。` };
  }

  return { ok: false, message: '未知操作，无法确认。' };
}

function handleBookingSubmit(event) {
  event.preventDefault();
  const roomId = el.bookingRoom.value;
  const date = el.bookingDate.value;
  const startTime = el.bookingStart.value;
  const endTime = el.bookingEnd.value;
  const title = el.bookingTitle.value.trim() || '项目讨论';
  const attendees = Number(el.bookingAttendees.value || 1);
  const purpose = el.bookingPurpose.value.trim() || '会议';
  const proposal = buildBookingProposal({ roomId, date, startTime, endTime, title, attendees, purpose });
  if (proposal.kind === 'booking-conflict') {
    showProposal(proposal);
    return;
  }
  showProposal(proposal);
  closeSheets();
}

function handleJoinWaitlistFromSheet() {
  const roomId = el.bookingRoom.value;
  const start = makeDateTime(el.bookingDate.value, el.bookingStart.value);
  const end = makeDateTime(el.bookingDate.value, el.bookingEnd.value);
  const evaluation = evaluateSpace(roomId, start, end, false);
  if (evaluation.available) {
    showToast('该时段仍可预约，无需加入候补。');
    return;
  }
  const entry = {
    id: `wait-${Date.now()}`,
    actorId: 'member-a',
    actorName: '成员甲',
    targetId: roomId,
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    status: 'active',
    createdAt: new Date().toISOString(),
  };
  state.waitlists.push(entry);
  addAudit(state.role, '加入候补', 'waitlist', entry.id);
  showToast('已加入候补；若阻断来自预约或 offer，释放时会生成限时 offer。');
  closeSheets();
  render();
}

function openBookingSheet(slot = selectedSlot || {}) {
  const now = new Date();
  el.bookingId.value = '';
  el.bookingRoom.value = slot.roomId || state.rooms[0].id;
  el.bookingDate.value = slot.date || state.selectedDate || toISODate(now);
  el.bookingStart.value = slot.start || '10:00';
  el.bookingEnd.value = slot.end || addMinutesToTime(slot.start || '10:00', 60);
  el.bookingTitle.value = '项目讨论';
  el.bookingAttendees.value = 4;
  el.bookingPurpose.value = '项目沟通';
  openSheet(el.bookingSheet);
  updateBookingPreview();
}

function openBookingDetail(bookingId) {
  const booking = state.bookings.find((item) => item.id === bookingId);
  if (!booking) return;
  const detail = document.createElement('div');
  detail.className = 'detail-block';
  detail.innerHTML = `<p><strong>标题：</strong>${escapeHtml(booking.title)}</p>
    <p><strong>空间：</strong>${escapeHtml(roomName(booking.targetId))}</p>
    <p><strong>时段：</strong>${formatDateTimeRange(booking.startAt, booking.endAt)}</p>
    <p><strong>组织者：</strong>${escapeHtml(booking.organizerName)}</p>
    <p><strong>状态：</strong><span class="status-pill ${booking.status}">${statusLabel(booking.status)}</span></p>
    <p><strong>物理资源：</strong>${booking.resourceIds.map(roomName).join('、')}</p>
    <div class="booking-actions">
      ${booking.requiresCheckIn && isBookableStatus(booking.status) ? `<button class="primary-button" id="detailCheckIn" type="button">签到</button>` : ''}
      <button class="danger-button" id="detailCancel" type="button">取消预约</button>
    </div>`;
  el.roomDetail.replaceChildren(detail);
  openSheet(el.roomSheet);
  document.getElementById('detailCancel')?.addEventListener('click', () => cancelBooking(booking.id));
  document.getElementById('detailCheckIn')?.addEventListener('click', () => checkIn(booking.id));
}

function updateBookingPreview() {
  const roomId = el.bookingRoom.value;
  const start = makeDateTime(el.bookingDate.value, el.bookingStart.value);
  const end = makeDateTime(el.bookingDate.value, el.bookingEnd.value);
  const attendees = Number(el.bookingAttendees.value || 1);
  const evaluation = evaluateSpace(roomId, start, end, false, attendees);
  const policy = DEFAULT_POLICIES[roomId] || {};
  el.bookingPreview.innerHTML = `
    <p><strong>预览：</strong>${escapeHtml(roomName(roomId))} · ${formatTimeRange(start, end)}</p>
    <p>${evaluation.available ? '当前可预约。' : `当前不可预约：${escapeHtml(evaluation.reason || '命中规则')}`}</p>
    <p>策略：最多提前 ${policy.maxAdvanceDays || 90} 天，单次最长 ${policy.maxDurationMinutes || 720} 分钟，审批 ${policy.approvalRequired ? '需要' : '不需要'}，签到 ${policy.checkInRequired ? '需要' : '不需要'}。</p>
  `;
  el.joinWaitlistButton.disabled = evaluation.available || !String(evaluation.reason || '').includes('预约');
}

function openRoomDetail(roomId) {
  const space = allSpaces().find((item) => item.id === roomId);
  if (!space) return;
  const status = spaceStatus(roomId, new Date());
  const future = state.bookings.filter((booking) => isBookableStatus(booking.status) && resourceTargets(booking).includes(roomId)).slice(0, 4);
  el.roomDetail.innerHTML = `<div class="detail-block">
    <p><strong>名称：</strong>${escapeHtml(space.name)}</p>
    <p><strong>类型：</strong>${ROOM_KIND_LABEL[space.kind] || space.kind}</p>
    <p><strong>位置：</strong>${escapeHtml(space.location)}</p>
    <p><strong>容量：</strong>${space.capacity} 人</p>
    <p><strong>设备：</strong>${space.equipment.join('、') || '无'}</p>
    <p><strong>当前状态：</strong><span class="status-pill ${status.status}">${status.label}</span> · 下一可用：${escapeHtml(status.nextAvailable)}</p>
    <p><strong>组合关系：</strong>${space.id === 'room1' || space.id === 'room2' ? '可与另一间标准会议室组成「会议室一 + 会议室二」，组合预约会同时锁定两个物理房间。' : '无组合关系。'}</p>
    <h3>未来预约</h3>
    ${future.length ? `<ul>${future.map((booking) => `<li>${escapeHtml(booking.title)} · ${formatDateTimeRange(booking.startAt, booking.endAt)}</li>`).join('')}</ul>` : '<p class="empty-state">暂无未来预约。</p>'}
    <div class="booking-actions">${state.role === 'admin' ? `<button class="text-button" id="detailEditRoom" type="button">修改空间</button>` : ''}</div>
  </div>`;
  openSheet(el.roomSheet);
  document.getElementById('detailEditRoom')?.addEventListener('click', () => openRoomSheet(roomId));
}

function openRoomSheet(roomId = '') {
  const room = state.rooms.find((item) => item.id === roomId);
  el.roomId.value = room?.id || '';
  el.roomName.value = room?.name || '';
  el.roomType.value = room?.kind || 'small';
  el.roomLocation.value = room?.location || '';
  el.roomCapacity.value = room?.capacity || 4;
  el.roomEquipment.value = room?.equipment?.join('、') || '';
  openSheet(el.roomFormSheet);
}

function handleRoomSubmit(event) {
  event.preventDefault();
  const id = el.roomId.value;
  const payload = {
    name: el.roomName.value.trim(),
    kind: el.roomType.value,
    location: el.roomLocation.value.trim(),
    capacity: Number(el.roomCapacity.value || 1),
    equipment: el.roomEquipment.value.split(/[、,，]/).map((item) => item.trim()).filter(Boolean),
    active: true,
  };
  if (id) {
    const room = state.rooms.find((item) => item.id === id);
    Object.assign(room, payload, { version: (room.version || 1) + 1 });
    addAudit(state.role, '修改房间', 'room', room.id);
    showToast('空间已修改。');
  } else {
    const room = { id: `room-${Date.now()}`, version: 1, ...payload };
    state.rooms.push(room);
    addAudit(state.role, '新增房间', 'room', room.id);
    showToast('空间已新增。');
  }
  closeSheets();
  persist();
  render();
}

function openRuleSheet(ruleId = '') {
  const rule = state.dynamicRules.find((item) => item.id === ruleId);
  el.ruleId.value = rule?.id || '';
  el.ruleRoom.innerHTML = state.rooms.filter((room) => room.active).map((room) => `<option value="${room.id}">${escapeHtml(room.name)}</option>`).join('');
  el.ruleRoom.value = rule?.roomId || state.rooms[0]?.id || '';
  el.ruleKind.value = rule?.kind || 'maintenance';
  el.ruleDate.value = rule?.date || state.selectedDate || toISODate(new Date());
  el.ruleStart.value = rule?.start || '00:00';
  el.ruleEnd.value = rule?.end || '23:59';
  el.ruleReason.value = rule?.reason || '临时维修';
  openSheet(el.ruleSheet);
}

function handleRuleSubmit(event) {
  event.preventDefault();
  const id = el.ruleId.value;
  const payload = {
    roomId: el.ruleRoom.value,
    kind: el.ruleKind.value,
    date: el.ruleDate.value,
    start: el.ruleStart.value,
    end: el.ruleEnd.value,
    startAt: makeDateTime(el.ruleDate.value, el.ruleStart.value).toISOString(),
    endAt: makeDateTime(el.ruleDate.value, el.ruleEnd.value).toISOString(),
    reason: el.ruleReason.value.trim(),
  };
  if (id) {
    const rule = state.dynamicRules.find((item) => item.id === id);
    Object.assign(rule, payload, { version: (rule.version || 1) + 1 });
    addAudit(state.role, '修改动态规则', 'rule', rule.id, `版本 ${rule.version}`);
    showToast('动态规则已修改。');
  } else {
    const rule = { id: `rule-${Date.now()}`, version: 1, ...payload };
    state.dynamicRules.push(rule);
    addAudit(state.role, '创建动态规则', 'rule', rule.id);
    showToast('动态规则已创建。');
  }
  closeSheets();
  persist();
  render();
}

function cancelBooking(bookingId) {
  const booking = state.bookings.find((item) => item.id === bookingId);
  if (!booking) return;
  if (!confirm(`取消预约「${booking.title}」并释放资源？`)) return;
  booking.status = 'cancelled';
  addAudit(state.role, '取消预约', 'booking', booking.id);
  processWaitlistAfterRelease(booking.resourceIds, booking.startAt, booking.endAt);
  showToast('预约已取消，资源已释放。');
  persist();
  render();
}

function checkIn(bookingId) {
  const booking = state.bookings.find((item) => item.id === bookingId);
  if (!booking) return;
  booking.checkedIn = true;
  booking.status = 'checked_in';
  addAudit(state.role, '签到', 'booking', booking.id);
  showToast('签到成功，预约状态已更新。');
  persist();
  render();
}

function cancelWaitlist(entryId) {
  const entry = state.waitlists.find((item) => item.id === entryId);
  if (!entry) return;
  entry.status = 'cancelled';
  addAudit(state.role, '取消候补', 'waitlist', entry.id);
  showToast('已退出候补。');
  persist();
  render();
}

function acceptOffer(offerId) {
  const offer = state.offers.find((item) => item.id === offerId);
  if (!offer || offer.status !== 'active') return;
  const entry = state.waitlists.find((item) => item.id === offer.entryId);
  if (!entry) return;
  const now = new Date();
  if (new Date(offer.expiresAt) < now) {
    offer.status = 'expired';
    persist();
    processNextOffer(entry.targetId, entry.startAt, entry.endAt);
    showToast('offer 已过期，已尝试下一名候补。');
    render();
    return;
  }
  const booking = {
    id: `b-${Date.now()}`,
    title: '候补转正预约',
    purpose: '候补 offer 接受',
    organizerId: entry.actorId,
    organizerName: entry.actorName,
    attendeeCount: 4,
    startAt: entry.startAt,
    endAt: entry.endAt,
    status: 'confirmed',
    resourceIds: offer.resourceIds?.length ? offer.resourceIds : resourceTargets({ targetId: entry.targetId, resourceIds: allSpaces().find((space) => space.id === entry.targetId)?.memberRoomIds || [entry.targetId] }),
    targetId: entry.targetId,
    requiresCheckIn: false,
    checkedIn: false,
    version: 1,
  };
  state.bookings.push(booking);
  entry.status = 'promoted';
  offer.status = 'accepted';
  addAudit(state.role, '接受候补 offer', 'booking', booking.id);
  showToast('候补 offer 已接受并转为正式预约。');
  persist();
  render();
}

function reviewApplication(action) {
  const [id, decision] = action.split('|');
  const app = state.applications.find((item) => item.id === id);
  if (!app) return;
  const start = new Date(app.startAt);
  const end = new Date(app.endAt);
  const evaluation = evaluateSpace(app.targetId, start, end, false);
  if (decision === 'approve') {
    if (!evaluation.available) {
      app.status = 'rejected_conflict';
      addAudit(state.role, '拒绝审批申请', 'application', app.id, evaluation.reason);
      showToast(`审批失败：${evaluation.reason || '目标时段不可用'}`);
    } else {
      const booking = {
        id: `b-${Date.now()}`,
        title: app.title,
        purpose: app.purpose,
        organizerId: app.requesterId,
        organizerName: app.requesterName,
        attendeeCount: app.attendeeCount,
        startAt: app.startAt,
        endAt: app.endAt,
        status: 'confirmed',
        resourceIds: resourceTargets({ targetId: app.targetId, resourceIds: allSpaces().find((space) => space.id === app.targetId)?.memberRoomIds || [app.targetId] }),
        targetId: app.targetId,
        requiresCheckIn: false,
        checkedIn: false,
        version: 1,
      };
      state.bookings.push(booking);
      app.status = 'approved';
      addAudit(state.role, '批准审批申请', 'booking', booking.id);
      showToast('审批通过，正式预约已创建。');
    }
  } else {
    app.status = 'rejected';
    addAudit(state.role, '拒绝审批申请', 'application', app.id);
    showToast('审批申请已拒绝。');
  }
  persist();
  render();
}

function generateOfferForNextWaitlist(resourceIds, startAt, endAt) {
  const start = new Date(startAt);
  const end = new Date(endAt);
  const target = state.waitlists
    .filter((entry) => entry.status === 'active' && !state.offers.some((offer) => offer.entryId === entry.id && offer.status === 'active'))
    .filter((entry) => intervalsOverlap(start, end, new Date(entry.startAt), new Date(entry.endAt)))
    .map((entry) => ({ entry, ids: resourceTargets({ targetId: entry.targetId, resourceIds: allSpaces().find((space) => space.id === entry.targetId)?.memberRoomIds || [entry.targetId] }) }))
    .filter(({ ids }) => ids.every((id) => resourceIds.includes(id)))
    .sort((a, b) => a.entry.createdAt.localeCompare(b.entry.createdAt))[0]?.entry;
  if (!target) return null;
  const offer = {
    id: `offer-${Date.now()}`,
    entryId: target.id,
    targetId: target.targetId,
    resourceIds,
    startAt,
    endAt,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    status: 'active',
  };
  state.offers.push(offer);
  addAudit('system', '生成候补 offer', 'waitlist', target.id);
  showToast(`${target.actorName} 获得 5 分钟候补 offer。`);
  return offer;
}

function processWaitlistAfterRelease(resourceIds, startAt, endAt) {
  return generateOfferForNextWaitlist(resourceIds, startAt, endAt);
}

function processNextOffer() {
  if (currentOfferTimer) window.clearInterval(currentOfferTimer);
  currentOfferTimer = window.setInterval(() => {
    const now = new Date();
    const expired = state.offers.filter((offer) => offer.status === 'active' && new Date(offer.expiresAt) < now);
    if (!expired.length) return;
    expired.forEach((offer) => {
      offer.status = 'expired';
      const entry = state.waitlists.find((item) => item.id === offer.entryId);
      if (entry) generateOfferForNextWaitlist(offer.resourceIds, offer.startAt, offer.endAt);
    });
    addAudit('system', '候补 offer 过期', 'offer', 'expired');
    persist();
    render();
  }, 30000);
}

function evaluateSpace(targetId, start, end, includeMessage, attendees = Number(el.bookingAttendees?.value || 1)) {
  const space = allSpaces().find((item) => item.id === targetId);
  if (!space) return { available: false, reason: '空间不存在', blockedByRule: false, spaceName: targetId };
  if (!space.active) return { available: false, reason: '空间未启用', blockedByRule: false, spaceName: space.name };
  const attendeeCount = Number(attendees || 1);
  if (attendeeCount > space.capacity) {
    return { available: false, reason: `容量不足：最多 ${space.capacity} 人`, blockedByRule: false, spaceName: space.name };
  }
  const now = new Date();
  const policy = DEFAULT_POLICIES[targetId] || { maxAdvanceDays: 90, maxDurationMinutes: 720 };
  const maxAdvance = new Date(now);
  maxAdvance.setDate(now.getDate() + (policy.maxAdvanceDays || 90));
  if (start > maxAdvance) return { available: false, reason: `超出最早提前预订：最多提前 ${policy.maxAdvanceDays || 90} 天`, blockedByRule: false, spaceName: space.name };
  const duration = end - start;
  if (duration <= 0) return { available: false, reason: '结束时间必须晚于开始时间', blockedByRule: false, spaceName: space.name };
  if (duration > (policy.maxDurationMinutes || 720) * 60 * 1000) return { available: false, reason: `超出单次时长上限：${policy.maxDurationMinutes || 720} 分钟`, blockedByRule: false, spaceName: space.name };
  if (toISODate(start) !== toISODate(end)) return { available: false, reason: '首版不支持跨日预约', blockedByRule: false, spaceName: space.name };

  const resourceIds = space.memberRoomIds || [space.id];
  for (const roomId of resourceIds) {
    const ruleBlock = hasBlockingRule(roomId, start, end, false);
    if (ruleBlock) return { available: false, reason: ruleBlock, blockedByRule: true, spaceName: space.name };
  }

  const conflict = state.bookings.find((booking) => isBookableStatus(booking.status) && resourceTargets(booking).some((roomId) => resourceIds.includes(roomId)) && intervalsOverlap(start, end, new Date(booking.startAt), new Date(booking.endAt)));
  if (conflict) return { available: false, reason: `与预约「${conflict.title}」冲突`, blockedByRule: false, spaceName: space.name };

  const offer = state.offers.find((item) => item.status === 'active' && intervalsOverlap(start, end, new Date(item.startAt), new Date(item.endAt)) && item.resourceIds.some((id) => resourceIds.includes(id)));
  if (offer) return { available: false, reason: '已有候补 offer hold', blockedByRule: false, spaceName: space.name };

  return { available: true, reason: '', blockedByRule: false, spaceName: space.name };
}

function hasBlockingRule(roomId, start, end, protectedOnly) {
  const date = toISODate(start);
  const day = start.getDay();
  const time = localTime(start);
  const endTime = localTime(end);
  if (roomId === 'activity' && intervalsOverlap(start, end, makeDateTime(date, '11:30'), makeDateTime(date, '13:30'))) {
    return protectedOnly ? '活动室午餐保护规则' : '活动室午餐保护规则：11:30-13:30 用于午餐';
  }
  if (roomId === '505' && day === 2 && intervalsOverlap(start, end, makeDateTime(date, '00:00'), makeDateTime(date, '23:59'))) {
    return protectedOnly ? '505 周二保护规则' : '505 周二全天保护规则';
  }
  const dynamic = state.dynamicRules.find((rule) => rule.roomId === roomId && toISODate(new Date(rule.startAt)) === date && intervalsOverlap(start, end, makeDateTime(date, rule.start), makeDateTime(date, rule.end)));
  if (dynamic && !protectedOnly) return `${dynamic.reason}（${RULE_KIND_LABEL[dynamic.kind] || dynamic.kind}）`;
  return '';
}

function spaceStatus(spaceId, now = new Date()) {
  const nextHours = Array.from({ length: 12 }, (_, index) => index);
  for (const hour of nextHours) {
    const start = new Date(now.getTime() + hour * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const result = evaluateSpace(spaceId, start, end, false);
    if (result.available) return { status: 'available', label: '可用', nextAvailable: formatDateTime(start) };
    if (result.blockedByRule) return { status: 'disabled', label: '已禁用', nextAvailable: result.reason };
  }
  const booking = state.bookings.find((item) => isBookableStatus(item.status) && resourceTargets(item).includes(spaceId) && new Date(item.startAt) > now).sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
  if (booking) return { status: 'upcoming', label: '即将开始', nextAvailable: formatDateTime(new Date(booking.startAt)) };
  const occupied = state.bookings.find((item) => isBookableStatus(item.status) && resourceTargets(item).includes(spaceId) && new Date(item.startAt) <= now && new Date(item.endAt) > now);
  return { status: occupied ? 'occupied' : 'disabled', label: occupied ? '使用中' : '已禁用', nextAvailable: occupied ? formatDateTime(new Date(occupied.endAt)) : '暂无可用时段' };
}

function queuePosition(entry) {
  return state.waitlists.filter((item) => item.targetId === entry.targetId && item.startAt === entry.startAt && item.endAt === entry.endAt && item.status === 'active' && item.createdAt <= entry.createdAt).length;
}

function offerLabel(offer) {
  const remaining = Math.max(0, Math.round((new Date(offer.expiresAt) - new Date()) / 60000));
  return `${remaining} 分钟`;
}

function hydrateSelectors() {
  const roomOptions = allSpaces().map((space) => `<option value="${space.id}">${escapeHtml(space.name)}</option>`).join('');
  if (el.bookingRoom) el.bookingRoom.innerHTML = roomOptions;
  if (el.scheduleRoomFilter && !el.scheduleRoomFilter.value) el.scheduleRoomFilter.innerHTML = `<option value="all">全部空间</option>${roomOptions}`;
  if (el.ruleRoom && !el.ruleRoom.value) el.ruleRoom.innerHTML = state.rooms.filter((room) => room.active).map((room) => `<option value="${room.id}">${escapeHtml(room.name)}</option>`).join('');
}

function hydrateAgent() {
  updateLlmStatus(getStoredLlmKey() ? '已保存，仅保存在本机浏览器' : '未配置，使用本地解析', getStoredLlmKey() ? 'ready' : 'idle');
  if (el.agentMessages.children.length) return;
  addAgentMessage('assistant', '你好，我是会序演示 Agent。你可以查询小会议室、预约 503、把 504 设为维修，或配置 506 的预订策略。');
}

function addAgentMessage(role, text) {
  const node = document.createElement('div');
  node.className = `agent-message ${role}`;
  node.textContent = text;
  el.agentMessages.appendChild(node);
  el.agentMessages.scrollTop = el.agentMessages.scrollHeight;
}

function openSheet(sheet) {
  activeSheet = sheet;
  el.sheetBackdrop.classList.remove('hidden');
  sheet.classList.add('open');
}

function closeSheets() {
  if (!activeSheet) return;
  activeSheet.classList.remove('open');
  el.sheetBackdrop.classList.add('hidden');
  activeSheet = null;
}

function showToast(message) {
  const node = document.createElement('div');
  node.className = 'toast';
  node.textContent = message;
  el.toastRegion.appendChild(node);
  window.setTimeout(() => node.remove(), 2800);
}

function addAudit(actor, action, entityType, entityId, detail = '') {
  state.audit.push({
    id: `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    actor,
    action,
    entityType,
    entityId,
    detail,
    createdAt: new Date().toISOString(),
  });
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, policies: DEFAULT_POLICIES }));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = loadInitialState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...initial, policies: DEFAULT_POLICIES }));
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (parsed.policies) Object.assign(DEFAULT_POLICIES, parsed.policies);
    return { ...loadInitialState(), ...parsed };
  } catch {
    return loadInitialState();
  }
}

function loadInitialState() {
  return JSON.parse(JSON.stringify(INITIAL_STATE));
}

function allSpaces() {
  const rooms = state.rooms.filter((room) => room.active).map((room) => ({ ...room, memberRoomIds: [room.id], kind: room.kind }));
  const bundles = state.bundles.filter((bundle) => bundle.active).map((bundle) => {
    const members = bundle.memberRoomIds.map((id) => state.rooms.find((room) => room.id === id)).filter(Boolean);
    return {
      id: bundle.id,
      name: bundle.name,
      kind: 'bundle',
      location: '组合空间',
      capacity: members.reduce((sum, room) => sum + room.capacity, 0),
      equipment: Array.from(new Set(members.flatMap((room) => room.equipment))),
      active: true,
      version: bundle.version,
      memberRoomIds: bundle.memberRoomIds,
    };
  });
  return [...rooms, ...bundles];
}

function resourceTargets(booking) {
  if (booking.resourceIds?.length) return booking.resourceIds;
  const space = allSpaces().find((item) => item.id === booking.targetId);
  return space?.memberRoomIds || [booking.targetId];
}

function isBookableStatus(status) {
  return ['confirmed', 'checked_in', 'updated', 'upcoming'].includes(status);
}

function statusLabel(status) {
  return {
    confirmed: '已确认',
    checked_in: '已到场',
    cancelled: '已取消',
    displaced: '已调整',
    pending: '待审批',
    approved: '已批准',
    rejected: '已拒绝',
    active: '候补中',
    promoted: '已转正',
  }[status] || status;
}

function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

function parseRelativeDate(text) {
  if (text.includes('今天')) return new Date();
  if (text.includes('明天')) return addDays(new Date(), 1);
  if (text.includes('后天')) return addDays(new Date(), 2);
  if (text.includes('下周二')) return nextWeekday(new Date(), 2);
  if (text.includes('本周五')) return nextWeekday(new Date(), 5, true);
  const match = text.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return null;
}

function nextWeekday(from, weekday, includeToday = false) {
  const date = new Date(from);
  const diff = (weekday - date.getDay() + 7) % 7 || (includeToday ? 0 : 7);
  date.setDate(date.getDate() + diff);
  return date;
}

function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function addDaysToISO(date, days, time) {
  return makeDateTime(toISODate(addDays(date, days)), time).toISOString();
}

function nextDays(count) {
  return Array.from({ length: count }, (_, index) => addDays(new Date(), index));
}

function toISODate(date) {
  const copy = new Date(date);
  copy.setMinutes(copy.getMinutes() - copy.getTimezoneOffset());
  return copy.toISOString().slice(0, 10);
}

function makeDateTime(dateKey, time) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hour, minute] = normalizeTime(time).split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute);
}

function formatDateTime(date) {
  return `${toISODate(date)} ${localTime(date)}`;
}

function formatDateTimeRange(start, end) {
  return `${formatDateTime(new Date(start))} - ${localTime(new Date(end))}`;
}

function formatTimeRange(start, end) {
  return `${localTime(new Date(start))}-${localTime(new Date(end))}`;
}

function formatLongDate(date) {
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date(date));
}

function formatShortDate(date) {
  return new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date(date));
}

function localTime(dateOrString) {
  const date = typeof dateOrString === 'string' ? dateOrString : new Date(dateOrString).toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit' });
  return normalizeTime(date);
}

function normalizeTime(value) {
  const [rawHour, rawMinute = '00'] = String(value).split(':');
  const hour = String(Number(rawHour) || 0).padStart(2, '0');
  const minute = String(Number(rawMinute) || 0).padStart(2, '0');
  return `${hour}:${minute}`;
}

function minutes(time) {
  const [hour, minute] = normalizeTime(time).split(':').map(Number);
  return hour * 60 + minute;
}

function addMinutesToTime(time, delta) {
  const total = minutes(time) + delta;
  const hour = Math.floor(total / 60) % 24;
  const minute = total % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function slotIndex(time) {
  const start = 8;
  return Math.max(0, Math.min(10, minutes(time) / 60 - start));
}

function roomName(id) {
  return allSpaces().find((space) => space.id === id)?.name || id;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function debounce(fn, wait) {
  let timer;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), wait);
  };
}

function x(id) {
  return { activity: 70, room1: 70, room2: 200, '503': 380, '504': 510, '505': 380, '506': 510 }[id] || 40;
}
function y(id) {
  return { activity: 82, room1: 248, room2: 248, '503': 96, '504': 204, '505': 96, '506': 204 }[id] || 40;
}
function w(id) {
  return id === 'activity' ? 160 : id === 'room1' || id === 'room2' ? 120 : 110;
}
function h(id) {
  return id === 'activity' ? 58 : id === 'room1' || id === 'room2' ? 58 : 58;
}

processNextOffer();
