document.addEventListener('DOMContentLoaded', () => {
    // --- Configuration: PASTE YOUR HIVEMQ CLOUD DETAILS HERE ---
    const brokerAddress = '69e0c30b2a924c79ab280e4349108270.s1.eu.hivemq.cloud';
    const brokerPort = 8884;
    const brokerUser = 'esp32fire';
    const brokerPass = 'Esp32fire1234';
    
    // --- MQTT Topics ---
    const state_topic = "fire-alarm/system/state";
    const floorlist_topic = "fire-alarm/system/floorlist";
    const command_topic = "fire-alarm/system/command";
    const response_topic = "fire-alarm/system/response";

    const clientId = 'WebAppDashboard_' + Math.random().toString(16).substr(2, 8);
    
    // --- DOM Elements ---
    const body = document.body;
    const statusTitle = document.getElementById('status-title');
    const statusSubtitle = document.getElementById('status-subtitle');
    const iconNormal = document.getElementById('icon-normal');
    const iconAlert = document.getElementById('icon-alert');
    const iconMuted = document.getElementById('icon-muted');
    const alertListContainer = document.getElementById('alert-list-container');
    const actionButtonsContainer = document.getElementById('action-buttons-container');
    const silenceButton = document.getElementById('silence-button');
    const testAlertButton = document.getElementById('test-alert-button');
    const muteGauge = document.getElementById('mute-gauge');
    const muteProgressRing = document.getElementById('mute-progress-ring');
    const muteCountdownText = document.getElementById('mute-countdown-text');
    const floorListDiv = document.getElementById('floor-list');
    const addFloorForm = document.getElementById('add-floor-form');
    
    let muteInterval;
    const alarmSound = new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YW'+'c3T19AAAAA'); 
    alarmSound.loop = true;

    const options = {
        clientId: clientId,
        username: brokerUser,
        password: brokerPass,
        clean: true,
        connectTimeout: 4000
    };

    const client = mqtt.connect(`wss://${brokerAddress}:${brokerPort}/mqtt`, options);

    client.on('connect', () => {
        statusTitle.textContent = 'CONNECTED';
        statusSubtitle.textContent = 'System is online and monitoring.';
        body.className = 'state-normal';
        client.subscribe([state_topic, floorlist_topic, response_topic], { qos: 0 });
        client.publish(command_topic, JSON.stringify({ action: "GET_STATE" }));
    });

    client.on('message', (topic, payload) => {
        const message = payload.toString();
        const data = JSON.parse(message);

        if (topic === state_topic) {
            renderState(data);
        } else if (topic === floorlist_topic) {
            renderFloorList(data.floors);
        } else if (topic === response_topic) {
            alert(data.message);
        }
    });

    client.on('close', () => {
        body.className = 'state-disconnected';
        statusTitle.textContent = 'DISCONNECTED';
        statusSubtitle.textContent = 'Connection lost. Retrying...';
    });

    function renderState(state) {
        clearInterval(muteInterval);
        [iconNormal, iconAlert, iconMuted].forEach(icon => icon.style.display = 'none');
        
        if (state.isMuted) {
            body.className = 'state-muted';
            statusTitle.textContent = 'SYSTEM MUTED';
            statusSubtitle.textContent = 'Alarm is temporarily silenced.';
            iconMuted.style.display = 'block';
            alertListContainer.innerHTML = '';
            actionButtonsContainer.classList.add('hidden');
            muteGauge.classList.remove('hidden');
            alarmSound.pause();
            
            let remaining = state.muteTimeRemaining;
            const totalDuration = 30000;

            const updateGauge = () => {
                if (remaining < 0) remaining = 0;
                const progress = (remaining / totalDuration);
                const seconds = Math.ceil(remaining / 1000);
                muteCountdownText.textContent = `${seconds}`;
                muteProgressRing.style.strokeDasharray = `${progress * 100}, 100`;
                if (remaining <= 0) {
                    clearInterval(muteInterval);
                }
                remaining -= 1000;
            };
            updateGauge();
            muteInterval = setInterval(updateGauge, 1000);
        }
        else if (state.alertActive) {
            body.className = 'state-alert';
            statusTitle.textContent = 'FIRE ALERT';
            statusSubtitle.textContent = 'Emergency signal detected!';
            iconAlert.style.display = 'block';
            silenceButton.disabled = false;
            testAlertButton.disabled = true;
            actionButtonsContainer.classList.remove('hidden');
            muteGauge.classList.add('hidden');
            
            alertListContainer.innerHTML = '';
            if (state.alertLog && state.alertLog.length > 0) {
                state.alertLog.forEach(label => {
                    alertListContainer.innerHTML += `<div class="alert-item">${label}</div>`;
                });
            }
            if (alarmSound.paused) alarmSound.play();
        } 
        else {
            body.className = 'state-normal';
            statusTitle.textContent = 'ALL CLEAR';
            statusSubtitle.textContent = 'System is armed and monitoring.';
            iconNormal.style.display = 'block';
            alertListContainer.innerHTML = '';
            silenceButton.disabled = true;
            testAlertButton.disabled = false;
            actionButtonsContainer.classList.remove('hidden');
            muteGauge.classList.add('hidden');
            alarmSound.pause();
            alarmSound.currentTime = 0;
        }
    }

    function renderFloorList(floors) {
        floorListDiv.innerHTML = '';
        if (floors && floors.length > 0) {
            floors.forEach(floor => {
                const item = document.createElement('div');
                item.className = 'floor-item';
                item.dataset.index = floor.index;
                item.dataset.label = floor.label;
                item.innerHTML = `
                    <span class="floor-label">${floor.label} <small>(GPIO: ${floor.pin})</small></span>
                    <div class="buttons">
                        <button class="rename-btn" title="Rename"><svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button>
                        <button class="delete-btn" title="Delete"><svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg></button>
                    </div>`;
                floorListDiv.appendChild(item);
            });
        } else {
            floorListDiv.innerHTML = '<p style="text-align:center;color:var(--text-muted-color);">No floors configured.</p>';
        }
    }

    function publishCommand(command) {
        client.publish(command_topic, JSON.stringify(command));
    }

    silenceButton.addEventListener('click', () => {
        publishCommand({ action: 'MUTE_ALARM' });
    });

    testAlertButton.addEventListener('click', () => {
        publishCommand({ action: 'TEST_ALERT' });
    });

    addFloorForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const pin = document.getElementById('new-floor-pin').value;
        const label = document.getElementById('new-floor-label').value;
        if (pin && label.trim()) {
            publishCommand({ action: 'ADD_FLOOR', pin: parseInt(pin), label: label.trim() });
            addFloorForm.reset();
        }
    });

    floorListDiv.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (!button) return;
        const floorItem = button.closest('.floor-item');
        const index = parseInt(floorItem.dataset.index);
        const currentLabel = floorItem.dataset.label;

        if (button.classList.contains('delete-btn')) {
            if (confirm(`Are you sure you want to delete "${currentLabel}"?`)) {
                publishCommand({ action: 'DELETE_FLOOR', index: index });
            }
        } else if (button.classList.contains('rename-btn')) {
            const newLabel = prompt(`Enter new name for "${currentLabel}":`, currentLabel);
            if (newLabel && newLabel.trim() !== '') {
                publishCommand({ action: 'RENAME_FLOOR', index: index, label: newLabel.trim() });
            }
        }
    });
});