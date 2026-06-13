// SwiftChat Client Logic
document.addEventListener('DOMContentLoaded', () => {
  // Application State
  const state = {
    token: localStorage.getItem('jwt_token') || '',
    username: localStorage.getItem('username') || '',
    activeRoomId: '',
    rooms: [],
    ws: null
  };

  // DOM Elements
  const authSection = document.getElementById('auth-section');
  const chatSection = document.getElementById('chat-section');
  
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const loginError = document.getElementById('login-error');
  const registerError = document.getElementById('register-error');
  const toRegisterLink = document.getElementById('to-register');
  const toLoginLink = document.getElementById('to-login');
  
  const currentUserDisplay = document.getElementById('current-user-display');
  const logoutBtn = document.getElementById('logout-btn');
  const roomsListContainer = document.getElementById('rooms-list-container');
  const openCreateRoomBtn = document.getElementById('open-create-room-btn');
  
  const noRoomState = document.getElementById('no-room-state');
  const chatActiveState = document.getElementById('chat-active-state');
  const activeRoomName = document.getElementById('active-room-name');
  const activeRoomDesc = document.getElementById('active-room-desc');
  const wsStatus = document.getElementById('ws-status');
  const messagesLog = document.getElementById('messages-log');
  const messageForm = document.getElementById('message-form');
  const messageInput = document.getElementById('message-input');
  
  const createRoomDialog = document.getElementById('create-room-dialog');
  const createRoomForm = document.getElementById('create-room-form');
  const createRoomError = document.getElementById('create-room-error');
  const closeDialogBtn = document.getElementById('close-dialog-btn');
  const cancelRoomBtn = document.getElementById('cancel-room-btn');

  // --- INITIALIZE ---
  if (state.token && state.username) {
    showDashboard();
  } else {
    showAuth();
  }

  // --- PASSWORD VISIBILITY TOGGLING ---
  document.querySelectorAll('.toggle-password').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = btn.previousElementSibling;
      if (input.type === 'password') {
        input.type = 'text';
        btn.textContent = '🙈';
        btn.setAttribute('aria-label', 'Hide password');
      } else {
        input.type = 'password';
        btn.textContent = '👁️';
        btn.setAttribute('aria-label', 'Show password');
      }
    });
  });

  // --- AUTH NAVIGATION ---
  toRegisterLink.addEventListener('click', (e) => {
    e.preventDefault();
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    registerError.textContent = '';
  });

  toLoginLink.addEventListener('click', (e) => {
    e.preventDefault();
    registerForm.classList.add('hidden');
    loginForm.classList.remove('hidden');
    loginError.textContent = '';
  });

  // --- REGISTER SUBMIT ---
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    registerError.textContent = '';
    const username = registerForm.username.value.trim();
    const password = registerForm.password.value;

    try {
      const res = await fetch('/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      // Success
      registerForm.reset();
      // Reset eye toggles
      registerForm.querySelectorAll('.toggle-password').forEach(btn => btn.textContent = '👁️');
      registerForm.querySelector('input[type="text"]').type = 'password'; // revert type if altered
      
      // Auto toggle to login & fill username
      registerForm.classList.add('hidden');
      loginForm.classList.remove('hidden');
      loginForm.username.value = username;
      loginError.style.color = '#00e676';
      loginError.textContent = 'Account created successfully! Please log in.';
      setTimeout(() => {
        loginError.style.color = 'hsl(var(--accent-error))';
      }, 5000);
    } catch (err) {
      registerError.textContent = err.message;
    }
  });

  // --- LOGIN SUBMIT ---
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.textContent = '';
    const username = loginForm.username.value.trim();
    const password = loginForm.password.value;

    try {
      const res = await fetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }

      // Store in State + Storage
      state.token = data.token;
      state.username = data.username;
      localStorage.setItem('jwt_token', data.token);
      localStorage.setItem('username', data.username);
      
      loginForm.reset();
      showDashboard();
    } catch (err) {
      loginError.textContent = err.message;
    }
  });

  // --- LOGOUT ---
  logoutBtn.addEventListener('click', () => {
    // Close active socket
    if (state.ws) {
      state.ws.close();
      state.ws = null;
    }

    state.token = '';
    state.username = '';
    state.activeRoomId = '';
    state.rooms = [];
    
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('username');
    
    showAuth();
  });

  // --- ROOMS MANAGEMENT ---
  async function loadRooms() {
    try {
      const res = await fetch('/rooms', {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${state.token}` }
      });
      if (res.status === 401) {
        logoutBtn.click();
        return;
      }
      const data = await res.json();
      state.rooms = data;
      renderRoomsList();
    } catch (err) {
      console.error('Failed to load rooms:', err);
    }
  }

  function renderRoomsList() {
    roomsListContainer.innerHTML = '';
    if (state.rooms.length === 0) {
      roomsListContainer.innerHTML = '<div style="padding: 1rem; text-align: center; color: hsl(var(--text-muted)); font-size: 0.8rem;">No channels yet. Create one!</div>';
      return;
    }

    state.rooms.forEach(room => {
      const button = document.createElement('button');
      button.className = `room-item ${state.activeRoomId === room.id ? 'active' : ''}`;
      button.innerHTML = `
        <span class="room-item-name"># ${escapeHTML(room.name)}</span>
        <span class="room-item-desc">${escapeHTML(room.description || 'No description')}</span>
      `;
      button.addEventListener('click', () => selectRoom(room.id));
      roomsListContainer.appendChild(button);
    });
  }

  // Dialog Controls
  openCreateRoomBtn.addEventListener('click', () => {
    createRoomError.textContent = '';
    createRoomForm.reset();
    createRoomDialog.showModal();
  });

  const closeDialog = () => {
    createRoomDialog.close();
  };

  closeDialogBtn.addEventListener('click', closeDialog);
  cancelRoomBtn.addEventListener('click', closeDialog);

  // Light dismiss: Close on outside click
  createRoomDialog.addEventListener('click', (e) => {
    const dialogDimensions = createRoomDialog.getBoundingClientRect();
    if (
      e.clientX < dialogDimensions.left ||
      e.clientX > dialogDimensions.right ||
      e.clientY < dialogDimensions.top ||
      e.clientY > dialogDimensions.bottom
    ) {
      createRoomDialog.close();
    }
  });

  // Create Room Submit
  createRoomForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    createRoomError.textContent = '';
    const name = createRoomForm.name.value.trim();
    const description = createRoomForm.description.value.trim();

    try {
      const res = await fetch('/rooms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${state.token}`
        },
        body: JSON.stringify({ name, description })
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to create room');
      }

      closeDialog();
      await loadRooms();
      selectRoom(data.id); // automatically enter newly created room
    } catch (err) {
      createRoomError.textContent = err.message;
    }
  });

  // --- ACTIVE ROOM SELECTION & WEBSOCKETS ---
  async function selectRoom(roomId) {
    if (state.activeRoomId === roomId) return;
    
    // Set UI selection
    state.activeRoomId = roomId;
    renderRoomsList();
    
    // Reset view
    noRoomState.classList.add('hidden');
    chatActiveState.classList.remove('hidden');
    messagesLog.innerHTML = '<div style="text-align: center; color: hsl(var(--text-muted));">Loading history...</div>';
    
    // Find room details
    const room = state.rooms.find(r => r.id === roomId);
    if (!room) return;
    activeRoomName.textContent = `# ${room.name}`;
    activeRoomDesc.textContent = room.description || 'No description';

    // 1. Fetch History
    try {
      const res = await fetch(`/rooms/${roomId}/messages`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${state.token}` }
      });
      if (!res.ok) throw new Error('Could not load messages');
      
      const history = await res.json();
      messagesLog.innerHTML = '';
      history.forEach(msg => appendMessage(msg));
      scrollToBottom();
    } catch (err) {
      messagesLog.innerHTML = `<div style="text-align: center; color: hsl(var(--accent-error));">Failed to load chat history.</div>`;
      console.error(err);
    }

    // 2. Establish WebSocket Connection
    if (state.ws) {
      state.ws.close();
      state.ws = null;
    }

    updateWSStatus('connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socketUrl = `${protocol}//${window.location.host}/ws/${roomId}?token=${state.token}`;

    state.ws = new WebSocket(socketUrl);

    state.ws.onopen = () => {
      updateWSStatus('connected');
    };

    state.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.room_id === state.activeRoomId) {
          appendMessage(msg);
          scrollToBottom();
        }
      } catch (err) {
        console.error('Failed to parse socket message:', err);
      }
    };

    state.ws.onclose = (e) => {
      console.log('WebSocket connection closed:', e.reason);
      // Only show disconnected if we haven't switched rooms
      if (state.activeRoomId === roomId) {
        updateWSStatus('disconnected');
      }
    };

    state.ws.onerror = (err) => {
      console.error('WebSocket encountered an error:', err);
      if (state.activeRoomId === roomId) {
        updateWSStatus('disconnected');
      }
    };
  }

  // --- SENDING MESSAGES ---
  messageForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const content = messageInput.value.trim();
    if (!content) return;

    if (!state.ws || state.ws.readyState !== WebSocket.OPEN) {
      alert('Cannot send message: WebSocket is not connected.');
      return;
    }

    // Send payload
    state.ws.send(JSON.stringify({ content }));
    messageInput.value = '';
    messageInput.focus();
  });

  // --- UI SWITCHING HELPERS ---
  function showDashboard() {
    authSection.classList.add('hidden');
    chatSection.classList.remove('hidden');
    currentUserDisplay.textContent = state.username;
    
    // Reset room selected
    state.activeRoomId = '';
    noRoomState.classList.remove('hidden');
    chatActiveState.classList.add('hidden');
    
    loadRooms();
  }

  function showAuth() {
    chatSection.classList.add('hidden');
    authSection.classList.remove('hidden');
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
    
    loginForm.reset();
    registerForm.reset();
    loginError.textContent = '';
    registerError.textContent = '';
  }

  function updateWSStatus(status) {
    wsStatus.className = 'room-status';
    const text = wsStatus.querySelector('.status-text');
    
    if (status === 'connected') {
      wsStatus.classList.add('connected');
      text.textContent = 'Live';
    } else if (status === 'connecting') {
      text.textContent = 'Connecting...';
    } else {
      wsStatus.classList.add('disconnected');
      text.textContent = 'Disconnected';
    }
  }

  function appendMessage(msg) {
    const isOutgoing = msg.sender === state.username;
    const messageNode = document.createElement('div');
    messageNode.className = `message ${isOutgoing ? 'outgoing' : 'incoming'}`;
    
    const timeFormatted = formatTime(msg.timestamp);

    messageNode.innerHTML = `
      <div class="msg-meta">
        <span class="msg-sender">${escapeHTML(msg.sender)}</span>
        <span class="msg-time">${timeFormatted}</span>
      </div>
      <div class="msg-bubble">${escapeHTML(msg.content)}</div>
    `;

    // Remove "Loading history..." if present
    if (messagesLog.textContent === 'Loading history...' || messagesLog.textContent === 'No messages yet in this room.') {
      messagesLog.innerHTML = '';
    }

    messagesLog.appendChild(messageNode);
  }

  function scrollToBottom() {
    messagesLog.scrollTop = messagesLog.scrollHeight;
  }

  // --- GENERAL HELPERS ---
  function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
      tag => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
      }[tag] || tag)
    );
  }

  function formatTime(timestamp) {
    try {
      const date = new Date(timestamp);
      // Format as e.g., "3:45 PM"
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }
});
