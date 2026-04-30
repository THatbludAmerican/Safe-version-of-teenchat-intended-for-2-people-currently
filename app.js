const STORAGE_KEY = "pulseboard-v1";
const PRESENCE_KEY = "pulseboard-presence";
const HEARTBEAT_MS = 15000;
const FRIEND_ACTIVITY_WINDOW = 5 * 60 * 1000;
const REACTION_SET = ["👍", "🔥", "😂", "🎯", "👏"];
const channel = "BroadcastChannel" in window ? new BroadcastChannel("pulseboard-sync") : null;

const seedFriends = [
  { id: crypto.randomUUID(), name: "Sarah Lin", username: "sarah", notes: "college buddy, geometry wizard", addedDate: Date.now() - 86400000 * 5, lastActive: Date.now() - 120000 },
  { id: crypto.randomUUID(), name: "Miles Reed", username: "miles", notes: "gaming group, loves quick rematches", addedDate: Date.now() - 86400000 * 12, lastActive: Date.now() - 7200000 },
  { id: crypto.randomUUID(), name: "Priya Shah", username: "priya", notes: "study crew, equation helper", addedDate: Date.now() - 86400000 * 20, lastActive: Date.now() - 45000 }
];

const defaultState = {
  theme: "light",
  currentUser: {
    id: crypto.randomUUID(),
    name: "You",
    username: `guest${Math.floor(Math.random() * 900 + 100)}`
  },
  currentRoomId: "lobby",
  rooms: {
    lobby: {
      id: "lobby",
      name: "Lobby",
      messages: [],
      typing: {}
    }
  },
  friends: seedFriends,
  invitations: [],
  appData: {
    calculatorHistory: [],
    coordinatePoints: [],
    converter: { category: "temperature", value: 1, from: "celsius", to: "fahrenheit" },
    ticTacToe: { board: Array(9).fill(""), current: "X", winner: null },
    rps: { user: 0, opponent: 0, rounds: [] },
    guessing: { secret: null, guesses: [] }
  },
  ui: {
    activeView: "chat",
    lastActivityInviteType: "chat",
    draftSearch: ""
  }
};

const converterConfig = {
  temperature: {
    celsius: { label: "Celsius" },
    fahrenheit: { label: "Fahrenheit" },
    kelvin: { label: "Kelvin" }
  },
  distance: {
    meters: { label: "Meters", factor: 1 },
    kilometers: { label: "Kilometers", factor: 1000 },
    miles: { label: "Miles", factor: 1609.34 },
    feet: { label: "Feet", factor: 0.3048 }
  },
  weight: {
    kilograms: { label: "Kilograms", factor: 1 },
    pounds: { label: "Pounds", factor: 0.453592 },
    grams: { label: "Grams", factor: 0.001 }
  }
};

const els = {
  body: document.body,
  themeToggle: document.querySelector("#themeToggle"),
  displayNameInput: document.querySelector("#displayNameInput"),
  usernameInput: document.querySelector("#usernameInput"),
  createRoomBtn: document.querySelector("#createRoomBtn"),
  joinRoomBtn: document.querySelector("#joinRoomBtn"),
  roomIdInput: document.querySelector("#roomIdInput"),
  currentRoomLabel: document.querySelector("#currentRoomLabel"),
  copyInviteBtn: document.querySelector("#copyInviteBtn"),
  clearRoomBtn: document.querySelector("#clearRoomBtn"),
  quickInviteBtn: document.querySelector("#quickInviteBtn"),
  friendsList: document.querySelector("#friendsList"),
  notificationList: document.querySelector("#notificationList"),
  pendingInviteCount: document.querySelector("#pendingInviteCount"),
  toolNav: document.querySelector("#toolNav"),
  heroTitle: document.querySelector("#heroTitle"),
  messageCount: document.querySelector("#messageCount"),
  onlineCount: document.querySelector("#onlineCount"),
  messageSearchInput: document.querySelector("#messageSearchInput"),
  messageSearchTags: document.querySelector("#messageSearchTags"),
  messages: document.querySelector("#messages"),
  messageForm: document.querySelector("#messageForm"),
  messageInput: document.querySelector("#messageInput"),
  activeUsers: document.querySelector("#activeUsers"),
  typingIndicator: document.querySelector("#typingIndicator"),
  addFriendBtn: document.querySelector("#addFriendBtn"),
  friendModal: document.querySelector("#friendModal"),
  friendForm: document.querySelector("#friendForm"),
  friendModalTitle: document.querySelector("#friendModalTitle"),
  friendIdInput: document.querySelector("#friendIdInput"),
  friendNameInput: document.querySelector("#friendNameInput"),
  friendUsernameInput: document.querySelector("#friendUsernameInput"),
  friendNotesInput: document.querySelector("#friendNotesInput"),
  inviteModal: document.querySelector("#inviteModal"),
  inviteModalTitle: document.querySelector("#inviteModalTitle"),
  inviteModalCopy: document.querySelector("#inviteModalCopy"),
  inviteFriendOptions: document.querySelector("#inviteFriendOptions"),
  sendInviteBtn: document.querySelector("#sendInviteBtn"),
  calculatorInput: document.querySelector("#calculatorInput"),
  calculateBtn: document.querySelector("#calculateBtn"),
  clearCalcHistoryBtn: document.querySelector("#clearCalcHistoryBtn"),
  calculatorResult: document.querySelector("#calculatorResult"),
  calculatorHistory: document.querySelector("#calculatorHistory"),
  converterCategory: document.querySelector("#converterCategory"),
  converterValue: document.querySelector("#converterValue"),
  converterFrom: document.querySelector("#converterFrom"),
  converterTo: document.querySelector("#converterTo"),
  converterResult: document.querySelector("#converterResult"),
  equationInput: document.querySelector("#equationInput"),
  solveEquationBtn: document.querySelector("#solveEquationBtn"),
  equationResult: document.querySelector("#equationResult"),
  showGridToggle: document.querySelector("#showGridToggle"),
  showAxisToggle: document.querySelector("#showAxisToggle"),
  pointForm: document.querySelector("#pointForm"),
  pointXInput: document.querySelector("#pointXInput"),
  pointYInput: document.querySelector("#pointYInput"),
  exportPointsBtn: document.querySelector("#exportPointsBtn"),
  clearPointsBtn: document.querySelector("#clearPointsBtn"),
  pointsList: document.querySelector("#pointsList"),
  coordinateCanvas: document.querySelector("#coordinateCanvas"),
  coordinateStatus: document.querySelector("#coordinateStatus"),
  ticTacToeBoard: document.querySelector("#ticTacToeBoard"),
  ticTacToeStatus: document.querySelector("#ticTacToeStatus"),
  resetTicTacToeBtn: document.querySelector("#resetTicTacToeBtn"),
  rpsStatus: document.querySelector("#rpsStatus"),
  resetRpsBtn: document.querySelector("#resetRpsBtn"),
  secretNumberInput: document.querySelector("#secretNumberInput"),
  setSecretBtn: document.querySelector("#setSecretBtn"),
  guessInput: document.querySelector("#guessInput"),
  submitGuessBtn: document.querySelector("#submitGuessBtn"),
  resetGuessBtn: document.querySelector("#resetGuessBtn"),
  guessStatus: document.querySelector("#guessStatus"),
  guessHistory: document.querySelector("#guessHistory"),
  views: [...document.querySelectorAll(".view-panel")],
  tabs: [...document.querySelectorAll(".tool-tab")],
  inviteActivityBtns: [...document.querySelectorAll(".invite-activity-btn")],
  rpsChoices: [...document.querySelectorAll(".rps-choice")]
};

let state = loadState();
let inviteContext = { type: "chat", roomId: state.currentRoomId };
let typingTimer = null;
const currentSessionId = crypto.randomUUID();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return structuredClone(defaultState);
    }
    const parsed = JSON.parse(raw);
    return mergeState(structuredClone(defaultState), parsed);
  } catch {
    return structuredClone(defaultState);
  }
}

function mergeState(base, incoming) {
  return {
    ...base,
    ...incoming,
    currentUser: { ...base.currentUser, ...incoming.currentUser },
    rooms: { ...base.rooms, ...incoming.rooms },
    appData: { ...base.appData, ...incoming.appData },
    ui: { ...base.ui, ...incoming.ui },
    friends: Array.isArray(incoming.friends) ? incoming.friends : base.friends,
    invitations: Array.isArray(incoming.invitations) ? incoming.invitations : base.invitations
  };
}

function saveState(broadcast = true) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (broadcast && channel) {
    channel.postMessage({ type: "state-sync" });
  }
  render();
}

function sanitizeRoomId(value) {
  return (value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .slice(0, 32);
}

function getCurrentRoom() {
  if (!state.rooms[state.currentRoomId]) {
    state.rooms[state.currentRoomId] = { id: state.currentRoomId, name: state.currentRoomId, messages: [], typing: {} };
  }
  return state.rooms[state.currentRoomId];
}

function formatTime(timestamp) {
  return new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" }).format(timestamp);
}

function formatDate(timestamp) {
  return new Intl.DateTimeFormat([], { month: "short", day: "numeric" }).format(timestamp);
}

function setTheme(theme) {
  state.theme = theme;
  els.body.dataset.theme = theme === "dark" ? "dark" : "light";
}

function upsertCurrentUser() {
  const name = els.displayNameInput.value.trim() || state.currentUser.name;
  const username = sanitizeRoomId(els.usernameInput.value) || state.currentUser.username;
  state.currentUser = { ...state.currentUser, name, username };
  updatePresence();
  saveState();
}

function createRoom() {
  const id = `room-${Math.random().toString(36).slice(2, 8)}`;
  state.rooms[id] = { id, name: `Room ${id.slice(-4).toUpperCase()}`, messages: [], typing: {} };
  state.currentRoomId = id;
  updatePresence();
  saveState();
}

function joinRoom(roomId) {
  const id = sanitizeRoomId(roomId || els.roomIdInput.value);
  if (!id) {
    return;
  }
  if (!state.rooms[id]) {
    state.rooms[id] = { id, name: `Room ${id}`, messages: [], typing: {} };
  }
  state.currentRoomId = id;
  state.ui.activeView = "chat";
  updatePresence();
  saveState();
}

function clearRoomHistory() {
  const room = getCurrentRoom();
  room.messages = [];
  room.typing = {};
  saveState();
}

function addSystemMessage(text) {
  const room = getCurrentRoom();
  room.messages.push({
    id: crypto.randomUUID(),
    authorName: "System",
    authorUsername: "system",
    text,
    timestamp: Date.now(),
    reactions: {}
  });
}

function parseCommand(text) {
  if (!text.startsWith("/")) {
    return false;
  }
  const [command, ...rest] = text.slice(1).split(" ");
  if (command === "clear") {
    clearRoomHistory();
    return true;
  }
  if (command === "leave") {
    state.currentRoomId = "lobby";
    updatePresence();
    saveState();
    return true;
  }
  if (command === "invite") {
    const username = rest.join(" ").replace("@", "").trim();
    if (username) {
      const friend = state.friends.find((item) => item.username === username);
      if (friend) {
        sendInvites([friend.id], "chat", { roomId: state.currentRoomId });
      }
    }
    return true;
  }
  return false;
}

function sendMessage(text) {
  if (parseCommand(text)) {
    els.messageInput.value = "";
    return;
  }
  const room = getCurrentRoom();
  room.messages.push({
    id: crypto.randomUUID(),
    authorName: state.currentUser.name,
    authorUsername: state.currentUser.username,
    text: text.trim(),
    timestamp: Date.now(),
    reactions: {}
  });
  room.typing[state.currentUser.id] = false;
  els.messageInput.value = "";
  updatePresence();
  saveState();
}

function filteredMessages() {
  const search = state.ui.draftSearch.trim().toLowerCase();
  const messages = getCurrentRoom().messages;
  if (!search) {
    return messages;
  }
  return messages.filter((message) =>
    [message.authorName, message.authorUsername, message.text, Object.keys(message.reactions || {}).join(" ")]
      .join(" ")
      .toLowerCase()
      .includes(search)
  );
}

function toggleReaction(messageId, emoji) {
  const room = getCurrentRoom();
  const message = room.messages.find((item) => item.id === messageId);
  if (!message) {
    return;
  }
  const current = new Set(message.reactions[emoji] || []);
  if (current.has(state.currentUser.username)) {
    current.delete(state.currentUser.username);
  } else {
    current.add(state.currentUser.username);
  }
  message.reactions[emoji] = [...current];
  saveState();
}

function renderMessages() {
  const list = filteredMessages();
  els.messages.innerHTML = "";
  if (!list.length) {
    els.messages.innerHTML = `<div class="empty-state">No messages here yet. Start the room with a quick hello.</div>`;
    return;
  }
  const template = document.querySelector("#messageTemplate");
  list.forEach((message) => {
    const node = template.content.firstElementChild.cloneNode(true);
    node.querySelector(".message-author").textContent = message.authorName;
    node.querySelector(".message-username").textContent = `@${message.authorUsername}`;
    node.querySelector(".message-time").textContent = formatTime(message.timestamp);
    node.querySelector(".message-body").textContent = message.text;
    const reactions = node.querySelector(".message-reactions");
    REACTION_SET.forEach((emoji) => {
      const count = (message.reactions?.[emoji] || []).length;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "message-reaction-btn";
      button.textContent = count ? `${emoji} ${count}` : emoji;
      button.addEventListener("click", () => toggleReaction(message.id, emoji));
      reactions.appendChild(button);
    });
    els.messages.appendChild(node);
  });
}

function readPresence() {
  try {
    return JSON.parse(localStorage.getItem(PRESENCE_KEY) || "{}");
  } catch {
    return {};
  }
}

function activePresenceEntries() {
  const presence = readPresence();
  const now = Date.now();
  return Object.values(presence).filter((entry) => now - entry.timestamp < HEARTBEAT_MS * 2);
}

function updatePresence() {
  const presence = readPresence();
  presence[currentSessionId] = {
    sessionId: currentSessionId,
    userId: state.currentUser.id,
    username: state.currentUser.username,
    name: state.currentUser.name,
    roomId: state.currentRoomId,
    timestamp: Date.now()
  };
  localStorage.setItem(PRESENCE_KEY, JSON.stringify(presence));
  if (channel) {
    channel.postMessage({ type: "presence-sync" });
  }
}

function roomUsers() {
  return activePresenceEntries().filter((entry) => entry.roomId === state.currentRoomId);
}

function friendStatus(friend) {
  const onlineMatch = activePresenceEntries().some((entry) => entry.username === friend.username);
  const recentActivity = Date.now() - (friend.lastActive || 0) < FRIEND_ACTIVITY_WINDOW;
  return onlineMatch || recentActivity ? "online" : "offline";
}

function renderFriends() {
  els.friendsList.innerHTML = "";
  if (!state.friends.length) {
    els.friendsList.innerHTML = `<div class="empty-state">Add a few collaborators to start inviting them into rooms and apps.</div>`;
    return;
  }
  state.friends
    .slice()
    .sort((a, b) => {
      const aOnline = friendStatus(a) === "online" ? 0 : 1;
      const bOnline = friendStatus(b) === "online" ? 0 : 1;
      return aOnline - bOnline || b.lastActive - a.lastActive;
    })
    .forEach((friend) => {
      const card = document.createElement("article");
      card.className = "friend-card";
      const status = friendStatus(friend);
      card.innerHTML = `
        <div class="friend-card-head">
          <div>
            <strong>${friend.name}</strong>
            <div class="message-username">@${friend.username}</div>
          </div>
          <span class="status-dot ${status}"></span>
        </div>
        <p class="panel-copy">${friend.notes || "No notes yet."}</p>
        <div class="panel-copy">Added ${formatDate(friend.addedDate)}</div>
        <div class="friend-card-actions">
          <button class="friend-action" data-action="invite" data-id="${friend.id}" type="button">Invite</button>
          <button class="friend-action" data-action="edit" data-id="${friend.id}" type="button">Edit</button>
          <button class="friend-action" data-action="delete" data-id="${friend.id}" type="button">Delete</button>
        </div>
      `;
      els.friendsList.appendChild(card);
    });
}

function openFriendModal(friendId = null) {
  const friend = state.friends.find((item) => item.id === friendId);
  els.friendModalTitle.textContent = friend ? "Edit friend" : "Add friend";
  els.friendIdInput.value = friend?.id || "";
  els.friendNameInput.value = friend?.name || "";
  els.friendUsernameInput.value = friend?.username || "";
  els.friendNotesInput.value = friend?.notes || "";
  els.friendModal.showModal();
}

function saveFriend() {
  const id = els.friendIdInput.value;
  const payload = {
    id: id || crypto.randomUUID(),
    name: els.friendNameInput.value.trim(),
    username: sanitizeRoomId(els.friendUsernameInput.value),
    notes: els.friendNotesInput.value.trim(),
    addedDate: id ? state.friends.find((item) => item.id === id)?.addedDate || Date.now() : Date.now(),
    lastActive: Date.now()
  };
  if (!payload.name || !payload.username) {
    return;
  }
  const existingIndex = state.friends.findIndex((item) => item.id === payload.id);
  if (existingIndex >= 0) {
    state.friends[existingIndex] = { ...state.friends[existingIndex], ...payload };
  } else {
    state.friends.unshift(payload);
  }
  saveState();
  els.friendModal.close();
}

function deleteFriend(friendId) {
  state.friends = state.friends.filter((friend) => friend.id !== friendId);
  state.invitations = state.invitations.filter((invite) => invite.fromFriendId !== friendId && invite.toFriendId !== friendId);
  saveState();
}

function openInviteModal(type, metadata = {}) {
  inviteContext = { type, ...metadata };
  state.ui.lastActivityInviteType = type;
  els.inviteModalTitle.textContent = type === "chat" ? "Invite to room" : `Invite to ${type}`;
  els.inviteModalCopy.textContent = type === "chat"
    ? `Invite friends into room ${state.currentRoomId}.`
    : `Select one or more friends to collaborate in ${type}.`;
  els.inviteFriendOptions.innerHTML = "";
  if (!state.friends.length) {
    els.inviteFriendOptions.innerHTML = `<div class="empty-state">You need at least one saved friend before sending an invite.</div>`;
  } else {
    state.friends.forEach((friend) => {
      const option = document.createElement("label");
      option.className = "friend-card invite-option";
      option.innerHTML = `
        <input type="checkbox" value="${friend.id}">
        <div>
          <strong>${friend.name}</strong>
          <div class="message-username">@${friend.username}</div>
          <div class="panel-copy">${friend.notes || "No notes yet."}</div>
        </div>
      `;
      els.inviteFriendOptions.appendChild(option);
    });
  }
  els.inviteModal.showModal();
}

function sendInvites(friendIds, type, metadata = {}) {
  const invites = friendIds.map((friendId) => ({
    id: crypto.randomUUID(),
    fromFriendId: state.currentUser.id,
    fromName: state.currentUser.name,
    toFriendId: friendId,
    type,
    roomId: metadata.roomId || state.currentRoomId,
    status: "pending",
    timestamp: Date.now()
  }));
  state.invitations.unshift(...invites);
  state.friends = state.friends.map((friend) => friendIds.includes(friend.id) ? { ...friend, lastActive: Date.now() } : friend);
  addSystemMessage(`Sent ${type} invite${friendIds.length > 1 ? "s" : ""} to ${friendIds.length} friend${friendIds.length > 1 ? "s" : ""}.`);
  saveState();
}

function renderNotifications() {
  els.notificationList.innerHTML = "";
  const pending = state.invitations.filter((invite) => invite.status === "pending");
  els.pendingInviteCount.textContent = String(pending.length);
  if (!state.invitations.length) {
    els.notificationList.innerHTML = `<div class="empty-state">Invite activity will show up here.</div>`;
    return;
  }
  state.invitations.slice(0, 8).forEach((invite) => {
    const friend = state.friends.find((item) => item.id === invite.toFriendId);
    const card = document.createElement("article");
    card.className = "notification-card";
    card.innerHTML = `
      <div class="friend-card-head">
        <div>
          <strong>${friend?.name || "Friend"} invited</strong>
          <div class="message-username">${invite.type} • ${formatTime(invite.timestamp)}</div>
        </div>
        <span class="pill">${invite.status}</span>
      </div>
      <p class="panel-copy">${invite.fromName} invited ${friend?.name || "a friend"} to ${invite.type}${invite.roomId ? ` in room ${invite.roomId}` : ""}.</p>
      <div class="notification-actions">
        <button class="friend-action" data-invite-action="accept" data-id="${invite.id}" type="button">Accept</button>
        <button class="friend-action" data-invite-action="decline" data-id="${invite.id}" type="button">Decline</button>
      </div>
    `;
    els.notificationList.appendChild(card);
  });
}

function updateInviteStatus(inviteId, status) {
  const invite = state.invitations.find((item) => item.id === inviteId);
  if (!invite) {
    return;
  }
  invite.status = status;
  if (status === "accepted" && invite.roomId) {
    joinRoom(invite.roomId);
    addSystemMessage(`Invite accepted for ${invite.type}.`);
  }
  saveState();
}

function renderUsers() {
  const users = roomUsers();
  els.activeUsers.innerHTML = "";
  if (!users.length) {
    els.activeUsers.innerHTML = `<div class="empty-state">No active users tracked in this room yet.</div>`;
    return;
  }
  users.forEach((user) => {
    const pill = document.createElement("div");
    pill.className = "user-pill";
    pill.innerHTML = `
      <div class="friend-card-head">
        <div>
          <strong>${user.name}</strong>
          <div class="message-username">@${user.username}</div>
        </div>
        <span class="status-dot online"></span>
      </div>
    `;
    els.activeUsers.appendChild(pill);
  });
}

function renderTyping() {
  const room = getCurrentRoom();
  const active = Object.entries(room.typing || {})
    .filter(([, isTyping]) => Boolean(isTyping))
    .map(([userId]) => {
      const user = activePresenceEntries().find((entry) => entry.userId === userId);
      return user?.name;
    })
    .filter(Boolean);
  els.typingIndicator.textContent = active.length ? `${active.join(", ")} typing...` : "Nobody is typing";
}

function setActiveView(view) {
  state.ui.activeView = view;
  saveState(false);
  render();
}

function evaluateExpression(expression) {
  if (!/^[0-9+\-*/().\s]+$/.test(expression)) {
    throw new Error("Only numbers and arithmetic operators are allowed.");
  }
  // Expression parsing is intentionally limited to simple arithmetic for safety.
  return Function(`"use strict"; return (${expression})`)();
}

function runCalculator() {
  try {
    const expression = els.calculatorInput.value.trim();
    const result = evaluateExpression(expression);
    els.calculatorResult.textContent = `${expression} = ${result}`;
    state.appData.calculatorHistory.unshift({ id: crypto.randomUUID(), expression, result, timestamp: Date.now() });
    state.appData.calculatorHistory = state.appData.calculatorHistory.slice(0, 8);
    saveState();
  } catch (error) {
    els.calculatorResult.textContent = error.message;
  }
}

function renderCalculatorHistory() {
  const items = state.appData.calculatorHistory;
  els.calculatorHistory.innerHTML = items.length
    ? items.map((entry) => `<div class="history-card"><strong>${entry.expression}</strong><div class="panel-copy">= ${entry.result}</div></div>`).join("")
    : `<div class="empty-state">Calculator history will appear here.</div>`;
}

function renderConverterOptions() {
  els.converterCategory.innerHTML = Object.keys(converterConfig)
    .map((key) => `<option value="${key}">${key[0].toUpperCase() + key.slice(1)}</option>`)
    .join("");
  const category = state.appData.converter.category;
  els.converterCategory.value = category;
  const units = converterConfig[category];
  const options = Object.entries(units).map(([key, value]) => `<option value="${key}">${value.label}</option>`).join("");
  els.converterFrom.innerHTML = options;
  els.converterTo.innerHTML = options;
  els.converterFrom.value = state.appData.converter.from;
  els.converterTo.value = state.appData.converter.to;
  els.converterValue.value = state.appData.converter.value;
}

function convertValue() {
  const { category, value, from, to } = state.appData.converter;
  const numeric = Number(value);
  if (Number.isNaN(numeric)) {
    els.converterResult.textContent = "Enter a valid number to convert.";
    return;
  }
  let result = 0;
  if (category === "temperature") {
    const celsius = from === "celsius" ? numeric : from === "fahrenheit" ? (numeric - 32) * 5 / 9 : numeric - 273.15;
    result = to === "celsius" ? celsius : to === "fahrenheit" ? (celsius * 9 / 5) + 32 : celsius + 273.15;
  } else {
    const base = numeric * converterConfig[category][from].factor;
    result = base / converterConfig[category][to].factor;
  }
  els.converterResult.textContent = `${numeric} ${from} = ${result.toFixed(3)} ${to}`;
}

function solveLinearEquation() {
  const input = els.equationInput.value.replace(/\s+/g, "");
  const match = input.match(/^([+-]?\d*\.?\d*)x([+-]\d*\.?\d*)?=([+-]?\d*\.?\d*)$/i);
  if (!match) {
    els.equationResult.textContent = "Use the form ax + b = c, for example 2x+5=11.";
    return;
  }
  const aRaw = match[1];
  const bRaw = match[2] || "0";
  const cRaw = match[3];
  const a = aRaw === "" || aRaw === "+" ? 1 : aRaw === "-" ? -1 : Number(aRaw);
  const b = Number(bRaw);
  const c = Number(cRaw);
  if (a === 0) {
    els.equationResult.textContent = "Coefficient a cannot be 0 in a linear equation.";
    return;
  }
  const x = (c - b) / a;
  els.equationResult.textContent = `x = ${x}. Rearranged from ${a}x + ${b} = ${c}.`;
}

function drawCoordinateCanvas() {
  const canvas = els.coordinateCanvas;
  const ctx = canvas.getContext("2d");
  const points = state.appData.coordinatePoints;
  const showGrid = els.showGridToggle.checked;
  const showAxis = els.showAxisToggle.checked;
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--surface-strong");
  ctx.fillRect(0, 0, width, height);

  const centerX = width / 2;
  const centerY = height / 2;
  const scale = 20;

  if (showGrid) {
    ctx.strokeStyle = "rgba(120, 130, 150, 0.18)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += scale) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += scale) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = "rgba(15, 123, 108, 0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(centerX, 0);
  ctx.lineTo(centerX, height);
  ctx.moveTo(0, centerY);
  ctx.lineTo(width, centerY);
  ctx.stroke();

  if (showAxis) {
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--muted");
    ctx.font = "12px IBM Plex Mono";
    ctx.fillText("x", width - 16, centerY - 8);
    ctx.fillText("y", centerX + 8, 14);
  }

  points.forEach((point, index) => {
    const px = centerX + point.x * scale;
    const py = centerY - point.y * scale;
    ctx.beginPath();
    ctx.fillStyle = "#e97e2a";
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--text");
    ctx.font = "12px IBM Plex Mono";
    ctx.fillText(`${index + 1}: (${point.x}, ${point.y})`, px + 8, py - 8);
  });
}

function renderPointsList() {
  const points = state.appData.coordinatePoints;
  els.pointsList.innerHTML = points.length
    ? points.map((point, index) => `<div class="history-card">Point ${index + 1}: (${point.x}, ${point.y})</div>`).join("")
    : `<div class="empty-state">Add a point to start plotting.</div>`;
}

function addPoint(x, y) {
  state.appData.coordinatePoints.push({ x, y });
  saveState();
}

function exportPoints() {
  const json = JSON.stringify(state.appData.coordinatePoints, null, 2);
  navigator.clipboard.writeText(json).then(() => {
    els.coordinateStatus.textContent = "Coordinate set copied to clipboard as JSON.";
  }, () => {
    els.coordinateStatus.textContent = json;
  });
}

function renderTicTacToe() {
  const game = state.appData.ticTacToe;
  els.ticTacToeBoard.innerHTML = "";
  game.board.forEach((value, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tic-cell";
    button.textContent = value;
    button.addEventListener("click", () => makeTicTacToeMove(index));
    els.ticTacToeBoard.appendChild(button);
  });
  els.ticTacToeStatus.textContent = game.winner
    ? game.winner === "draw" ? "Draw game. Reset for another round." : `${game.winner} wins this round.`
    : `Current turn: ${game.current}`;
}

function makeTicTacToeMove(index) {
  const game = state.appData.ticTacToe;
  if (game.board[index] || game.winner) {
    return;
  }
  game.board[index] = game.current;
  const wins = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];
  const winner = wins.find((line) => line.every((cell) => game.board[cell] === game.current));
  if (winner) {
    game.winner = game.current;
  } else if (game.board.every(Boolean)) {
    game.winner = "draw";
  } else {
    game.current = game.current === "X" ? "O" : "X";
  }
  saveState();
}

function playRps(choice) {
  const game = state.appData.rps;
  if (game.user >= 3 || game.opponent >= 3) {
    return;
  }
  const picks = ["rock", "paper", "scissors"];
  const opponent = picks[Math.floor(Math.random() * picks.length)];
  let result = "tie";
  if (choice !== opponent) {
    const win = (choice === "rock" && opponent === "scissors") || (choice === "paper" && opponent === "rock") || (choice === "scissors" && opponent === "paper");
    result = win ? "user" : "opponent";
  }
  if (result === "user") {
    game.user += 1;
  } else if (result === "opponent") {
    game.opponent += 1;
  }
  game.rounds.unshift({ choice, opponent, result });
  game.rounds = game.rounds.slice(0, 5);
  saveState();
}

function renderRps() {
  const game = state.appData.rps;
  const latest = game.rounds[0];
  const matchStatus = game.user >= 3 ? "You won the match." : game.opponent >= 3 ? "Opponent won the match." : "First to 3 wins.";
  els.rpsStatus.innerHTML = `
    <strong>${game.user} - ${game.opponent}</strong>
    <div class="panel-copy">${latest ? `Last round: you played ${latest.choice}, opponent played ${latest.opponent}.` : "Make your first move."}</div>
    <div class="panel-copy">${matchStatus}</div>
  `;
}

function setSecretNumber() {
  const secret = Number(els.secretNumberInput.value);
  if (!secret || secret < 1 || secret > 100) {
    els.guessStatus.textContent = "Choose a secret number between 1 and 100.";
    return;
  }
  state.appData.guessing.secret = secret;
  state.appData.guessing.guesses = [];
  saveState();
}

function submitGuess() {
  const guess = Number(els.guessInput.value);
  const secret = state.appData.guessing.secret;
  if (!secret) {
    els.guessStatus.textContent = "Set a secret number first.";
    return;
  }
  const difference = Math.abs(secret - guess);
  const hint = difference === 0 ? "Exact match." : difference <= 5 ? "Hot." : difference <= 15 ? "Warm." : "Cold.";
  state.appData.guessing.guesses.unshift({ guess, hint, timestamp: Date.now() });
  state.appData.guessing.guesses = state.appData.guessing.guesses.slice(0, 10);
  saveState();
}

function renderGuessing() {
  const game = state.appData.guessing;
  const latest = game.guesses[0];
  els.guessStatus.textContent = latest ? `${latest.guess}: ${latest.hint}` : "No guesses yet.";
  els.guessHistory.innerHTML = game.guesses.length
    ? game.guesses.map((entry) => `<div class="history-card">${entry.guess} • ${entry.hint}</div>`).join("")
    : `<div class="empty-state">Guess history will appear here.</div>`;
}

function renderSearchTags() {
  const room = getCurrentRoom();
  const authors = [...new Set(room.messages.map((message) => `@${message.authorUsername}`))].slice(0, 5);
  els.messageSearchTags.innerHTML = authors.length
    ? authors.map((tag) => `<button class="search-tag" type="button" data-search-tag="${tag}">${tag}</button>`).join("")
    : "";
}

function renderViewState() {
  els.tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.view === state.ui.activeView));
  els.views.forEach((view) => view.classList.toggle("active", view.id === `${state.ui.activeView}View`));
}

function renderHeader() {
  els.displayNameInput.value = state.currentUser.name;
  els.usernameInput.value = state.currentUser.username;
  els.currentRoomLabel.textContent = state.currentRoomId;
  const room = getCurrentRoom();
  els.messageCount.textContent = String(room.messages.length);
  els.onlineCount.textContent = String(roomUsers().length);
  const titles = {
    chat: "Chat + mini-app collaboration without a backend",
    calculator: "Calculate together and keep the room thread intact",
    converter: "Convert units in one tab, invite collaborators from the same sidebar",
    solver: "Solve simple equations while the room stays live",
    coordinates: "Map points visually and share the coordinate set with friends",
    tictactoe: "Challenge a friend without leaving the room",
    rps: "Quick best-of-5 matches for fast rematches",
    guessing: "Hot and cold guessing with persistent round history"
  };
  els.heroTitle.textContent = titles[state.ui.activeView] || titles.chat;
  els.messageSearchInput.value = state.ui.draftSearch;
}

function render() {
  setTheme(state.theme);
  renderHeader();
  renderFriends();
  renderNotifications();
  renderMessages();
  renderUsers();
  renderTyping();
  renderSearchTags();
  renderViewState();
  renderCalculatorHistory();
  renderConverterOptions();
  convertValue();
  renderPointsList();
  drawCoordinateCanvas();
  renderTicTacToe();
  renderRps();
  renderGuessing();
}

function handleStorageSync() {
  state = loadState();
  render();
}

els.themeToggle.addEventListener("click", () => {
  setTheme(state.theme === "light" ? "dark" : "light");
  saveState();
});

els.displayNameInput.addEventListener("change", upsertCurrentUser);
els.usernameInput.addEventListener("change", upsertCurrentUser);
els.createRoomBtn.addEventListener("click", createRoom);
els.joinRoomBtn.addEventListener("click", () => joinRoom());
els.copyInviteBtn.addEventListener("click", async () => {
  const link = `${location.origin}${location.pathname}#room=${state.currentRoomId}`;
  await navigator.clipboard.writeText(link);
});
els.clearRoomBtn.addEventListener("click", clearRoomHistory);
els.quickInviteBtn.addEventListener("click", () => openInviteModal("chat", { roomId: state.currentRoomId }));
els.addFriendBtn.addEventListener("click", () => openFriendModal());
els.friendForm.addEventListener("submit", (event) => {
  event.preventDefault();
  saveFriend();
});
els.sendInviteBtn.addEventListener("click", () => {
  const selected = [...els.inviteFriendOptions.querySelectorAll("input:checked")].map((input) => input.value);
  if (!selected.length) {
    return;
  }
  sendInvites(selected, inviteContext.type, inviteContext);
  els.inviteModal.close();
});
els.toolNav.addEventListener("click", (event) => {
  const button = event.target.closest(".tool-tab");
  if (!button) {
    return;
  }
  setActiveView(button.dataset.view);
});
els.messageForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = els.messageInput.value.trim();
  if (text) {
    sendMessage(text);
  }
});
els.messageInput.addEventListener("input", () => {
  const room = getCurrentRoom();
  room.typing[state.currentUser.id] = Boolean(els.messageInput.value.trim());
  saveState(false);
  if (typingTimer) {
    clearTimeout(typingTimer);
  }
  typingTimer = setTimeout(() => {
    room.typing[state.currentUser.id] = false;
    saveState();
  }, 1200);
});
els.messageSearchInput.addEventListener("input", () => {
  state.ui.draftSearch = els.messageSearchInput.value;
  renderMessages();
});
els.messageSearchTags.addEventListener("click", (event) => {
  const button = event.target.closest("[data-search-tag]");
  if (!button) {
    return;
  }
  state.ui.draftSearch = button.dataset.searchTag;
  render();
});
els.friendsList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) {
    return;
  }
  const { action, id } = button.dataset;
  if (action === "invite") {
    sendInvites([id], "chat", { roomId: state.currentRoomId });
  }
  if (action === "edit") {
    openFriendModal(id);
  }
  if (action === "delete") {
    deleteFriend(id);
  }
});
els.notificationList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-invite-action]");
  if (!button) {
    return;
  }
  updateInviteStatus(button.dataset.id, button.dataset.inviteAction === "accept" ? "accepted" : "declined");
});
els.inviteActivityBtns.forEach((button) => {
  button.addEventListener("click", () => openInviteModal(button.dataset.activity, { roomId: state.currentRoomId }));
});
els.calculateBtn.addEventListener("click", runCalculator);
els.clearCalcHistoryBtn.addEventListener("click", () => {
  state.appData.calculatorHistory = [];
  saveState();
});
els.converterCategory.addEventListener("change", () => {
  const category = els.converterCategory.value;
  const unitKeys = Object.keys(converterConfig[category]);
  state.appData.converter = { category, value: els.converterValue.value, from: unitKeys[0], to: unitKeys[1] || unitKeys[0] };
  saveState();
});
["input", "change"].forEach((eventName) => {
  els.converterValue.addEventListener(eventName, () => {
    state.appData.converter.value = els.converterValue.value;
    convertValue();
    saveState(false);
  });
  els.converterFrom.addEventListener(eventName, () => {
    state.appData.converter.from = els.converterFrom.value;
    convertValue();
    saveState(false);
  });
  els.converterTo.addEventListener(eventName, () => {
    state.appData.converter.to = els.converterTo.value;
    convertValue();
    saveState(false);
  });
});
els.solveEquationBtn.addEventListener("click", solveLinearEquation);
els.pointForm.addEventListener("submit", (event) => {
  event.preventDefault();
  addPoint(Number(els.pointXInput.value), Number(els.pointYInput.value));
  els.pointForm.reset();
});
els.clearPointsBtn.addEventListener("click", () => {
  state.appData.coordinatePoints = [];
  saveState();
});
els.exportPointsBtn.addEventListener("click", exportPoints);
els.showGridToggle.addEventListener("change", drawCoordinateCanvas);
els.showAxisToggle.addEventListener("change", drawCoordinateCanvas);
els.coordinateCanvas.addEventListener("mousemove", (event) => {
  const rect = els.coordinateCanvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * els.coordinateCanvas.width;
  const y = ((event.clientY - rect.top) / rect.height) * els.coordinateCanvas.height;
  const cartesianX = ((x - els.coordinateCanvas.width / 2) / 20).toFixed(1);
  const cartesianY = (((els.coordinateCanvas.height / 2) - y) / 20).toFixed(1);
  els.coordinateStatus.textContent = `Cursor: (${cartesianX}, ${cartesianY})`;
});
els.resetTicTacToeBtn.addEventListener("click", () => {
  state.appData.ticTacToe = { board: Array(9).fill(""), current: "X", winner: null };
  saveState();
});
els.rpsChoices.forEach((button) => button.addEventListener("click", () => playRps(button.dataset.choice)));
els.resetRpsBtn.addEventListener("click", () => {
  state.appData.rps = { user: 0, opponent: 0, rounds: [] };
  saveState();
});
els.setSecretBtn.addEventListener("click", setSecretNumber);
els.submitGuessBtn.addEventListener("click", submitGuess);
els.resetGuessBtn.addEventListener("click", () => {
  state.appData.guessing = { secret: null, guesses: [] };
  saveState();
});

window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY || event.key === PRESENCE_KEY) {
    handleStorageSync();
  }
});

if (channel) {
  channel.addEventListener("message", handleStorageSync);
}

setInterval(updatePresence, HEARTBEAT_MS);

const roomHash = location.hash.match(/room=([a-z0-9-_]+)/i)?.[1];
if (roomHash) {
  state.currentRoomId = sanitizeRoomId(roomHash);
}

updatePresence();
render();
