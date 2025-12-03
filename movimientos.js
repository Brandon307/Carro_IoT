// ==========================================================
//           CONFIGURACIÓN
// ==========================================================
const IP_BACKEND = '54.163.143.157';
const API_URL = `http://${IP_BACKEND}:5500/api/control`;
const DISPOSITIVO_ID = 1;
const LOCAL_STORAGE_KEY = `iot_demos_${DISPOSITIVO_ID}`;

// ==========================================================
//           VARIABLES GLOBALES
// ==========================================================
let velocidadSeleccionada = 200;
let secuenciaDemo = [];
let demosGuardadas = [];
let demoSeleccionada = null;
let ejecucionEnCurso = false;
let ws = null;

// ==========================================================
//           INICIALIZACIÓN
// ==========================================================
const toast = new bootstrap.Toast(document.getElementById('liveToast'));

// ==========================================================
//           FUNCIONES UTILITARIAS
// ==========================================================

function mostrarToast(mensaje, tipo = 'info') {
    const toastHeader = document.querySelector('#liveToast .toast-header');
    
    switch(tipo) {
        case 'success':
            toastHeader.className = 'toast-header bg-success text-white';
            break;
        case 'error':
            toastHeader.className = 'toast-header bg-danger text-white';
            break;
        case 'warning':
            toastHeader.className = 'toast-header bg-warning text-dark';
            break;
        default:
            toastHeader.className = 'toast-header bg-primary text-white';
    }
    
    document.getElementById('toast-body').innerText = mensaje;
    toast.show();
}

// ==========================================================
//           WEB SOCKET CONEXIÓN
// ==========================================================

function conectarWebSocket() {
    try {
        const wsUrl = `ws://${IP_BACKEND}:8081`;
        ws = new WebSocket(wsUrl);
        
        ws.onopen = function() {
            console.log('✅ WebSocket conectado');
            mostrarToast('Conectado al servidor WebSocket', 'success');
        };
        
        ws.onmessage = function(event) {
            console.log('📨 Mensaje WebSocket recibido:', event.data);
        };
        
        ws.onerror = function(error) {
            console.error('❌ Error WebSocket:', error);
        };
        
        ws.onclose = function() {
            console.log('🔌 WebSocket desconectado');
            setTimeout(conectarWebSocket, 5000);
        };
        
    } catch (error) {
        console.error('Error al conectar WebSocket:', error);
    }
}

// ==========================================================
//           ENVÍO DE COMANDOS
// ==========================================================

async function enviarComando(endpoint, body) {
    try {
        const response = await fetch(`${API_URL}/${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }

        const data = await response.json();
        console.log('Respuesta del servidor:', data);
        
        // Enviar también por WebSocket
        if (ws && ws.readyState === WebSocket.OPEN) {
            const wsMessage = JSON.stringify({
                dispositivo_id: DISPOSITIVO_ID,
                operacion_id: body.operacion_id,
                velocidad: body.velocidad || velocidadSeleccionada,
                speed: body.speed || velocidadSeleccionada
            });
            
            ws.send(wsMessage);
            console.log('Comando enviado por WebSocket:', wsMessage);
        }
        
        mostrarToast('Comando enviado', 'success');
        
    } catch (error) {
        console.error(`Error al enviar ${endpoint}:`, error);
        mostrarToast(`Error al enviar comando`, 'error');
    }
}

function enviarMovimiento(operacionId) {
    console.log(`Enviando movimiento: ${operacionId}`);
    
    const body = {
        dispositivo_id: DISPOSITIVO_ID,
        operacion_id: parseInt(operacionId),
        velocidad: velocidadSeleccionada,
        speed: velocidadSeleccionada
    };
    
    enviarComando('movimiento', body);
}

function enviarReporteObstaculo() {
    console.log('Enviando reporte de obstáculo');
    
    const body = {
        dispositivo_id: DISPOSITIVO_ID,
        obstaculo_id: 1
    };
    
    enviarComando('obstaculo', body);
}

// ==========================================================
//           CONTROL DE VELOCIDAD
// ==========================================================

document.addEventListener('DOMContentLoaded', function() {
    const speedRange = document.getElementById('speedRange');
    const speedValue = document.getElementById('speedValue');
    
    if (speedRange && speedValue) {
        speedValue.innerText = velocidadSeleccionada;
        speedRange.value = velocidadSeleccionada;

        speedRange.addEventListener('input', (e) => {
            velocidadSeleccionada = parseInt(e.target.value, 10);
            speedValue.innerText = velocidadSeleccionada;
            
            // Enviar actualización de velocidad
            if (ws && ws.readyState === WebSocket.OPEN) {
                const velocidadMsg = JSON.stringify({
                    dispositivo_id: DISPOSITIVO_ID,
                    velocidad: velocidadSeleccionada,
                    speed: velocidadSeleccionada
                });
                ws.send(velocidadMsg);
            }
        });
    }
});

// ==========================================================
//           CONTROL DE MOVIMIENTOS
// ==========================================================

// Event listener GLOBAL para todos los botones de movimiento
document.addEventListener('click', function(e) {
    const target = e.target.closest('button');
    
    if (!target) return;
    
    const operacionId = target.dataset.operacionId;
    const esBotonConstructor = target.closest('#demo-builder-botones');
    
    // Si es botón de control manual (NO del constructor)
    if (operacionId && !esBotonConstructor) {
        enviarMovimiento(operacionId);
    }
    
    // Si es botón de reportar obstáculo
    if (target.id === 'btn-report-front') {
        enviarReporteObstaculo();
    }
});

// ==========================================================
//           CONSTRUCTOR DE SECUENCIAS (SOLO UN EVENT LISTENER)
// ==========================================================

// Event listener ÚNICO para botones del constructor
document.getElementById('demo-builder-botones').addEventListener('click', function(e) {
    const target = e.target.closest('button.btn-add-demo');
    
    if (!target || !target.dataset.operacionId) return;
    
    const operacionId = parseInt(target.dataset.operacionId);
    const operacionTexto = target.textContent.trim();
    
    console.log('Agregando movimiento a secuencia:', operacionId, '-', operacionTexto);
    
    // Asegurar que secuenciaDemo existe
    if (!Array.isArray(secuenciaDemo)) {
        secuenciaDemo = [];
    }
    
    // Agregar a la secuencia
    secuenciaDemo.push(operacionId);
    
    // Actualizar la UI
    actualizarListaSecuenciaUI(operacionId, operacionTexto);
    
    mostrarToast(`Movimiento ${operacionId} añadido`, 'info');
});

function actualizarListaSecuenciaUI(operacionId, operacionTexto) {
    const listaSecuenciaUI = document.getElementById('lista-secuencia');
    if (!listaSecuenciaUI) return;
    
    // Eliminar mensaje "vacío" si existe
    const primerElemento = listaSecuenciaUI.firstElementChild;
    if (primerElemento && primerElemento.textContent.includes('Vacío')) {
        listaSecuenciaUI.innerHTML = '';
    }
    
    const li = document.createElement('li');
    li.className = 'list-group-item d-flex justify-content-between align-items-center';
    li.innerHTML = `
        <span>${secuenciaDemo.length}: ${operacionTexto}</span>
        <span class="badge bg-secondary">${operacionId}</span>
    `;
    
    listaSecuenciaUI.appendChild(li);
}

// ==========================================================
//           BOTONES DE ACCIÓN DEL CONSTRUCTOR
// ==========================================================

// Botón Limpiar
document.getElementById('btn-limpiar-demo').addEventListener('click', function() {
    secuenciaDemo = [];
    const listaSecuenciaUI = document.getElementById('lista-secuencia');
    if (listaSecuenciaUI) {
        listaSecuenciaUI.innerHTML = 
            '<li class="list-group-item text-muted">(Vacío) Agrega movimientos usando los botones arriba</li>';
    }
    mostrarToast('Secuencia limpiada', 'warning');
});

// Botón Guardar Demo
document.getElementById('btn-guardar-demo').addEventListener('click', function() {
    if (!Array.isArray(secuenciaDemo) || secuenciaDemo.length === 0) {
        mostrarToast('La secuencia está vacía.', 'warning');
        return;
    }

    console.log('Guardando demo con secuencia:', secuenciaDemo);
    
    const nombreDemo = prompt('Nombre para esta demo:', 
        `Demo ${new Date().toLocaleDateString('es-MX')}`);
    
    if (!nombreDemo || nombreDemo.trim() === '') {
        mostrarToast('Debes ingresar un nombre para la demo', 'warning');
        return;
    }
    
    guardarDemoLocal(nombreDemo.trim(), [...secuenciaDemo]);
});

// ==========================================================
//           GESTIÓN DE DEMOS GUARDADAS
// ==========================================================

function guardarDemoLocal(nombre, secuencia) {
    try {
        const nuevaDemo = {
            id: Date.now(),
            nombre: nombre,
            fecha: new Date().toISOString(),
            secuencia: [...secuencia],
            dispositivo_id: DISPOSITIVO_ID,
            total_pasos: secuencia.length
        };
        
        console.log('Nueva demo creada:', nuevaDemo);
        
        // Obtener demos existentes
        let demosActuales = [];
        const demosJSON = localStorage.getItem(LOCAL_STORAGE_KEY);
        
        if (demosJSON) {
            demosActuales = JSON.parse(demosJSON);
        }
        
        // Agregar nueva demo al inicio
        demosActuales.unshift(nuevaDemo);
        
        // Limitar a 20 demos máximo
        if (demosActuales.length > 20) {
            demosActuales = demosActuales.slice(0, 20);
        }
        
        // Guardar en localStorage
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(demosActuales));
        
        // Limpiar secuencia actual
        secuenciaDemo = [];
        const listaSecuenciaUI = document.getElementById('lista-secuencia');
        if (listaSecuenciaUI) {
            listaSecuenciaUI.innerHTML = 
                '<li class="list-group-item text-muted">(Vacío) Agrega movimientos usando los botones arriba</li>';
        }
        
        mostrarToast(`Demo "${nombre}" guardada exitosamente`, 'success');
        
        // Actualizar lista de demos
        cargarDemosGuardadas();
        
        return true;
        
    } catch (error) {
        console.error('Error guardando demo:', error);
        mostrarToast('Error al guardar la demo', 'error');
        return false;
    }
}

function cargarDemosGuardadas() {
    try {
        const demosJSON = localStorage.getItem(LOCAL_STORAGE_KEY);
        const listaDemos = document.getElementById('lista-demos');
        const sinDemosAlert = document.getElementById('sin-demos');
        
        if (!listaDemos) return;
        
        // Limpiar lista
        listaDemos.innerHTML = '';
        
        if (demosJSON) {
            demosGuardadas = JSON.parse(demosJSON);
            
            if (demosGuardadas.length === 0) {
                if (sinDemosAlert) sinDemosAlert.style.display = 'block';
                return;
            }
            
            if (sinDemosAlert) sinDemosAlert.style.display = 'none';
            
            // Agregar cada demo a la lista
            demosGuardadas.forEach(demo => {
                const demoElement = document.createElement('a');
                demoElement.href = '#';
                demoElement.className = 'list-group-item list-group-item-action';
                demoElement.dataset.demoId = demo.id;
                
                const fecha = new Date(demo.fecha);
                const fechaFormateada = fecha.toLocaleDateString('es-MX', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit'
                });
                
                const numPasos = demo.secuencia ? demo.secuencia.length : 0;
                
                demoElement.innerHTML = `
                    <div class="d-flex w-100 justify-content-between">
                        <h6 class="mb-1">${demo.nombre || `Demo ${demo.id}`}</h6>
                        <small>${numPasos} pasos</small>
                    </div>
                    <small class="text-muted">${fechaFormateada}</small>
                `;
                
                demoElement.addEventListener('click', (e) => {
                    e.preventDefault();
                    seleccionarDemo(demo);
                });
                
                listaDemos.appendChild(demoElement);
            });
        } else {
            if (sinDemosAlert) sinDemosAlert.style.display = 'block';
            demosGuardadas = [];
        }
        
    } catch (error) {
        console.error('Error cargando demos:', error);
        demosGuardadas = [];
    }
}

function seleccionarDemo(demo) {
    demoSeleccionada = demo;
    
    // Actualizar controles
    document.getElementById('demo-nombre').textContent = demo.nombre || `Demo ${demo.id}`;
    document.getElementById('demo-pasos').textContent = `${demo.secuencia?.length || 0} pasos`;
    
    const fecha = new Date(demo.fecha);
    document.getElementById('demo-fecha').textContent = fecha.toLocaleDateString('es-MX', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
    
    // Mostrar controles
    document.getElementById('demo-controls').style.display = 'block';
}

// ==========================================================
//           EJECUCIÓN DE DEMOS GUARDADAS
// ==========================================================

// Botón Ejecutar Demo
document.getElementById('btn-ejecutar-demo').addEventListener('click', async function() {
    if (!demoSeleccionada) {
        mostrarToast('Selecciona una demo primero', 'warning');
        return;
    }
    
    if (!demoSeleccionada.secuencia || demoSeleccionada.secuencia.length === 0) {
        mostrarToast('Esta demo no tiene pasos para ejecutar', 'warning');
        return;
    }
    
    console.log('Ejecutando demo:', demoSeleccionada.nombre);
    console.log('Secuencia:', demoSeleccionada.secuencia);
    
    ejecucionEnCurso = true;
    
    // Mostrar barra de progreso
    const ejecucionInfo = document.getElementById('ejecucion-info');
    const progressBar = document.getElementById('progress-bar');
    const ejecucionTexto = document.getElementById('ejecucion-texto');
    
    if (ejecucionInfo) ejecucionInfo.style.display = 'block';
    
    try {
        for (let i = 0; i < demoSeleccionada.secuencia.length; i++) {
            if (!ejecucionEnCurso) break;
            
            const paso = demoSeleccionada.secuencia[i];
            const porcentaje = ((i + 1) / demoSeleccionada.secuencia.length) * 100;
            
            // Actualizar UI
            if (progressBar) {
                progressBar.style.width = `${porcentaje}%`;
                progressBar.textContent = `${Math.round(porcentaje)}%`;
            }
            
            if (ejecucionTexto) {
                ejecucionTexto.textContent = `Paso ${i + 1}/${demoSeleccionada.secuencia.length} (Clave: ${paso})`;
            }
            
            // Enviar movimiento
            console.log(`Enviando paso ${i + 1}:`, paso);
            enviarMovimiento(paso);
            
            // Esperar 1.5 segundos
            await new Promise(resolve => setTimeout(resolve, 1500));
        }
        
        if (ejecucionEnCurso) {
            mostrarToast(`Demo "${demoSeleccionada.nombre}" completada`, 'success');
        }
        
    } catch (error) {
        console.error('Error ejecutando demo:', error);
        mostrarToast('Error ejecutando la demo', 'error');
    } finally {
        ejecucionEnCurso = false;
        if (ejecucionInfo) ejecucionInfo.style.display = 'none';
        if (progressBar) {
            progressBar.style.width = '0%';
            progressBar.textContent = '';
        }
    }
});

// Botón Detener
document.getElementById('btn-detener-demo').addEventListener('click', function() {
    ejecucionEnCurso = false;
    mostrarToast('Ejecución detenida', 'warning');
});

// Botón Eliminar
document.getElementById('btn-eliminar-demo').addEventListener('click', function() {
    if (!demoSeleccionada) return;
    
    if (confirm(`¿Eliminar la demo "${demoSeleccionada.nombre}"?`)) {
        // Filtrar la demo seleccionada
        demosGuardadas = demosGuardadas.filter(d => d.id !== demoSeleccionada.id);
        
        // Guardar en localStorage
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(demosGuardadas));
        
        // Actualizar UI
        cargarDemosGuardadas();
        demoSeleccionada = null;
        document.getElementById('demo-controls').style.display = 'none';
        
        mostrarToast('Demo eliminada', 'success');
    }
});

// ==========================================================
//           INICIALIZACIÓN COMPLETA
// ==========================================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('✅ Panel de Control IoT inicializado');
    
    // Inicializar secuenciaDemo
    secuenciaDemo = [];
    
    // Inicializar lista de secuencia
    const listaSecuenciaUI = document.getElementById('lista-secuencia');
    if (listaSecuenciaUI && !listaSecuenciaUI.hasChildNodes()) {
        listaSecuenciaUI.innerHTML = 
            '<li class="list-group-item text-muted">(Vacío) Agrega movimientos usando los botones arriba</li>';
    }
    
    // Conectar WebSocket
    conectarWebSocket();
    
    // Cargar demos guardadas
    cargarDemosGuardadas();
    
    // Configurar intervalo para recargar cada 30 segundos
    setInterval(() => {
        if (!ejecucionEnCurso) {
            cargarDemosGuardadas();
        }
    }, 30000);
    
    mostrarToast('Panel de Control listo', 'info');
});

// ==========================================================
//           MANEJO DE ERRORES
// ==========================================================

window.addEventListener('error', (event) => {
    console.error('Error global:', event.error);
});

// Mantener conexión activa
setInterval(() => {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ tipo: 'ping', dispositivo_id: DISPOSITIVO_ID }));
    }
}, 30000);