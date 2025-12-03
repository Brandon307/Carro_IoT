// ==========================================================
//           CONFIGURACIÓN
// ==========================================================
const IP_BACKEND = '54.163.143.157'; 
const API_URL = `http://${IP_BACKEND}:5500/api/control`;
const WS_URL = `http://${IP_BACKEND}:5500`;
const DISPOSITIVO_ID = 1;

// ==========================================================
//           REFERENCIAS AL DOM
// ==========================================================
const statusConexion = document.getElementById('status-conexion');
const listaMovimientos = document.getElementById('lista-movimientos');
const listaObstaculos = document.getElementById('lista-obstaculos');
const listaDemos = document.getElementById('lista-demos');

// ==========================================================
//           DEPURACIÓN
// ==========================================================

function logDebug(mensaje, data = null) {
    console.log(`[MONITOREO DEBUG] ${mensaje}`, data || '');
    
    // También mostrar en la interfaz si es crítico
    if (mensaje.includes('ERROR') || mensaje.includes('No se recibió')) {
        const debugDiv = document.getElementById('debug-info') || crearDebugDiv();
        debugDiv.innerHTML += `<div class="text-danger">${new Date().toLocaleTimeString()}: ${mensaje}</div>`;
    }
}

function crearDebugDiv() {
    const div = document.createElement('div');
    div.id = 'debug-info';
    div.className = 'mt-3 p-3 bg-light border rounded small';
    div.innerHTML = '<strong>Información de Depuración:</strong>';
    document.querySelector('.container').appendChild(div);
    return div;
}

// ==========================================================
//           FUNCIONES DE RENDERIZADO
// ==========================================================

function agregarItemLista(listaElement, texto, tipo = 'info') {
    console.log(`Agregando item a lista: ${texto}`);
    
    // Limpiar "Esperando datos..." si existe
    if (listaElement.children.length === 1 && 
        listaElement.children[0].innerText.includes("Esperando")) {
        listaElement.innerHTML = '';
    }

    const li = document.createElement('li');
    li.className = 'list-group-item';
    
    // Colores según tipo
    let colorClass = '';
    switch(tipo) {
        case 'peligro':
            colorClass = 'text-danger';
            break;
        case 'exito':
            colorClass = 'text-success';
            break;
        case 'advertencia':
            colorClass = 'text-warning';
            break;
        default:
            colorClass = '';
    }
    
    const fecha = new Date().toLocaleTimeString();
    li.innerHTML = `<strong class="${colorClass}">${texto}</strong> 
                    <br><small class="text-muted">${fecha}</small>`;
    
    listaElement.prepend(li);

    // Efecto visual para nuevos items
    li.style.backgroundColor = '#e8f5e9';
    setTimeout(() => {
        li.style.backgroundColor = '';
    }, 1000);

    // Limitar la lista a 10 items
    while (listaElement.children.length > 10) {
        listaElement.removeChild(listaElement.lastChild);
    }
}

async function cargarDatosIniciales() {
    try {
        logDebug('Cargando datos iniciales...');
        
        // Cargar últimos movimientos
        logDebug(`Haciendo fetch a: ${API_URL}/movimientos/${DISPOSITIVO_ID}`);
        const resMovs = await fetch(`${API_URL}/movimientos/${DISPOSITIVO_ID}`);
        
        logDebug(`Respuesta movimientos: ${resMovs.status} ${resMovs.statusText}`);
        
        if (resMovs.ok) {
            const movimientos = await resMovs.json();
            logDebug(`Movimientos recibidos: ${movimientos.length}`, movimientos);
            
            listaMovimientos.innerHTML = '';
            
            if (movimientos.length === 0) {
                listaMovimientos.innerHTML = '<li class="list-group-item text-muted">No hay movimientos registrados.</li>';
            } else {
                movimientos.forEach(mov => {
                    const fecha = new Date(mov.fecha_hora || mov.fecha || Date.now()).toLocaleTimeString();
                    const texto = mov.status_texto || mov.operacion || 'Movimiento desconocido';
                    const li = document.createElement('li');
                    li.className = 'list-group-item';
                    li.innerHTML = `<strong>${texto}</strong> <small class="text-muted float-end">${fecha}</small>`;
                    listaMovimientos.appendChild(li);
                });
            }
        } else {
            logDebug(`ERROR en fetch movimientos: ${resMovs.status}`);
            listaMovimientos.innerHTML = '<li class="list-group-item text-danger">Error al cargar movimientos</li>';
        }

        // Cargar últimos obstáculos
        logDebug(`Haciendo fetch a: ${API_URL}/obstaculos/${DISPOSITIVO_ID}`);
        const resObs = await fetch(`${API_URL}/obstaculos/${DISPOSITIVO_ID}`);
        
        if (resObs.ok) {
            const obstaculos = await resObs.json();
            logDebug(`Obstáculos recibidos: ${obstaculos.length}`, obstaculos);
            
            listaObstaculos.innerHTML = '';
            
            if (obstaculos.length === 0) {
                listaObstaculos.innerHTML = '<li class="list-group-item text-muted">No hay obstáculos reportados.</li>';
            } else {
                obstaculos.forEach(obs => {
                    const fecha = new Date(obs.fecha_hora || obs.fecha || Date.now()).toLocaleTimeString();
                    const texto = obs.status_texto || 'Obstáculo detectado';
                    const li = document.createElement('li');
                    li.className = 'list-group-item';
                    li.innerHTML = `<strong class="text-danger">${texto}</strong> <small class="text-muted float-end">${fecha}</small>`;
                    listaObstaculos.appendChild(li);
                });
            }
        }

        // Cargar últimas demos
        logDebug(`Haciendo fetch a: ${API_URL}/demos/${DISPOSITIVO_ID}`);
        const resDemos = await fetch(`${API_URL}/demos/${DISPOSITIVO_ID}`);
        
        if (resDemos.ok) {
            const demos = await resDemos.json();
            logDebug(`Demos recibidas: ${demos.length}`, demos);
            
            listaDemos.innerHTML = '';
            
            if (demos.length === 0) {
                listaDemos.innerHTML = '<li class="list-group-item text-muted">No hay demos registradas.</li>';
            } else {
                demos.forEach(demo => {
                    const fecha = new Date(demo.fecha_hora || demo.fecha || Date.now()).toLocaleTimeString();
                    const nombre = demo.nombre || `Demo #${demo.id}`;
                    const pasos = demo.total_movimientos || 0;
                    const li = document.createElement('li');
                    li.className = 'list-group-item';
                    li.innerHTML = `<strong>${nombre}</strong> (${pasos} pasos) <small class="text-muted float-end">${fecha}</small>`;
                    listaDemos.appendChild(li);
                });
            }
        }

        logDebug('Datos iniciales cargados correctamente');

    } catch (error) {
        logDebug(`ERROR en cargarDatosIniciales: ${error.message}`, error);
        statusConexion.className = 'alert alert-danger';
        statusConexion.innerHTML = '<i class="fa-solid fa-times-circle me-2"></i> Error al cargar datos iniciales.';
        
        // Mostrar error específico
        const errorDiv = document.createElement('div');
        errorDiv.className = 'alert alert-warning mt-2';
        errorDiv.innerHTML = `<small>${error.message}</small>`;
        statusConexion.appendChild(errorDiv);
    }
}

// ==========================================================
//           CONEXIÓN WEBSOCKET
// ==========================================================

logDebug('Iniciando conexión WebSocket...');
logDebug(`URL WebSocket: ${WS_URL}`);

const socket = io(WS_URL, {
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
    timeout: 20000
});

// Lista todos los eventos disponibles (para depuración)
socket.onAny((eventName, ...args) => {
    console.log(`[SOCKET EVENT] ${eventName}`, args);
    
    // Mostrar en debug si es relevante
    if (eventName.includes('movimiento') || eventName.includes('obstaculo') || eventName.includes('demo')) {
        const debugDiv = document.getElementById('debug-info') || crearDebugDiv();
        debugDiv.innerHTML += `<div class="text-info">${new Date().toLocaleTimeString()}: Evento recibido: ${eventName}</div>`;
    }
});

socket.on('connect', () => {
    logDebug(`✅ CONECTADO al servidor WebSocket. ID: ${socket.id}`);
    statusConexion.className = 'alert alert-success';
    statusConexion.innerHTML = `<i class="fa-solid fa-check-circle me-2"></i> Conectado en tiempo real. ID: ${socket.id}`;
    
    // Unirse al canal de monitoreo
    logDebug('Uniéndose al canal de monitoreo...');
    socket.emit('join_monitoring', { dispositivo_id: DISPOSITIVO_ID });
    
    // También probar otros eventos comunes
    socket.emit('join_room', `dispositivo_${DISPOSITIVO_ID}`);
    socket.emit('subscribe', { channel: 'movimientos' });
    
    // Cargar datos históricos
    setTimeout(() => cargarDatosIniciales(), 500);
});

socket.on('disconnect', (reason) => {
    logDebug(`❌ DESCONECTADO. Razón: ${reason}`);
    statusConexion.className = 'alert alert-danger';
    statusConexion.innerHTML = `<i class="fa-solid fa-plug-circle-xmark me-2"></i> Desconectado. ${reason}`;
});

socket.on('connect_error', (error) => {
    logDebug(`🔌 ERROR de conexión: ${error.message}`, error);
    statusConexion.className = 'alert alert-warning';
    statusConexion.innerHTML = `<i class="fa-solid fa-wifi me-2"></i> Error de conexión: ${error.message}`;
});

socket.on('reconnect', (attemptNumber) => {
    logDebug(`🔄 Reconectado. Intento: ${attemptNumber}`);
});

// ==========================================================
//           ESCUCHA DE EVENTOS ESPECÍFICOS
// ==========================================================

// Intentar múltiples nombres de eventos posibles
socket.on('nuevo_movimiento', (data) => {
    logDebug('🔄 Evento: nuevo_movimiento recibido', data);
    if (!data || !data.dispositivo_id || data.dispositivo_id == DISPOSITIVO_ID) {
        const texto = data?.status_texto || data?.operacion || 'Nuevo movimiento';
        agregarItemLista(listaMovimientos, texto, 'info');
    }
});

// También probar otros nombres de eventos
socket.on('movimiento', (data) => {
    logDebug('🔄 Evento: movimiento recibido (nombre alternativo)', data);
    if (!data || !data.dispositivo_id || data.dispositivo_id == DISPOSITIVO_ID) {
        const texto = data?.status_texto || data?.operacion || 'Movimiento detectado';
        agregarItemLista(listaMovimientos, texto, 'info');
    }
});

socket.on('operacion', (data) => {
    logDebug('🔄 Evento: operacion recibido', data);
    if (!data || !data.dispositivo_id || data.dispositivo_id == DISPOSITIVO_ID) {
        const texto = data?.status_texto || data?.operacion || 'Operación realizada';
        agregarItemLista(listaMovimientos, texto, 'info');
    }
});

socket.on('nuevo_obstaculo', (data) => {
    logDebug('⚠️ Evento: nuevo_obstaculo recibido', data);
    if (!data || !data.dispositivo_id || data.dispositivo_id == DISPOSITIVO_ID) {
        const texto = data?.status_texto || 'Obstáculo detectado';
        agregarItemLista(listaObstaculos, texto, 'peligro');
    }
});

socket.on('obstaculo', (data) => {
    logDebug('⚠️ Evento: obstaculo recibido (nombre alternativo)', data);
    if (!data || !data.dispositivo_id || data.dispositivo_id == DISPOSITIVO_ID) {
        const texto = data?.status_texto || 'Obstáculo reportado';
        agregarItemLista(listaObstaculos, texto, 'peligro');
    }
});

socket.on('actualizacion_demos', (data) => {
    logDebug('🤖 Evento: actualizacion_demos recibido', data);
    // Recargar la lista completa de demos
    cargarDatosIniciales();
});

socket.on('demo_guardada', (data) => {
    logDebug('💾 Evento: demo_guardada recibido', data);
    if (data) {
        const texto = `Demo guardada: ${data.nombre || 'Nueva demo'}`;
        agregarItemLista(listaDemos, texto, 'exito');
    }
});

socket.on('demo_ejecutada', (data) => {
    logDebug('▶️ Evento: demo_ejecutada recibido', data);
    if (data) {
        const texto = `Demo ejecutada: ${data.nombre || 'Demo'}`;
        agregarItemLista(listaMovimientos, texto, 'exito');
    }
});

// ==========================================================
//           FUNCIONES DE TEST
// ==========================================================

// Función para probar manualmente
function testWebSocket() {
    logDebug('=== INICIANDO PRUEBA MANUAL ===');
    
    // Enviar evento de prueba al servidor
    socket.emit('test_event', { 
        mensaje: 'Prueba desde monitoreo',
        timestamp: new Date().toISOString()
    });
    
    // Agregar item de prueba a la lista
    agregarItemLista(listaMovimientos, 'PRUEBA: Movimiento de prueba', 'info');
    
    logDebug('=== PRUEBA COMPLETADA ===');
}

// Exponer funciones para depuración en consola
window.debugMonitoreo = {
    test: testWebSocket,
    recargar: cargarDatosIniciales,
    socket: socket,
    log: logDebug
};

logDebug('Monitoreo.js cargado. Usa debugMonitoreo.test() en consola para pruebas.');