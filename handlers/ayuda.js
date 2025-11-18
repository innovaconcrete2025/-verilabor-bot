const bot = require("../bot");

async function handleAyuda(msg) {
  const chatId = msg.chat.id;

  const ayudaTexto =
`ℹ️ *Ayuda del Bot Verilabor*

Estas son las funciones disponibles:

🟢 *Entrada*  
Registra tu hora de entrada.  
El bot te pedirá primero la *ubicación actual* y después una *foto en vivo de la zona de trabajo*.  
No se permiten fotos reenviadas ni de galería.

🔴 *Salida*  
Registra tu hora de salida y solicita la ubicación.  
El sistema calcula automáticamente el *tiempo trabajado neto del día* (ya con el descanso estándar descontado) y lo muestra en el mensaje y en el historial del día.

🔺 *Salida urgente*  
Registra una salida antes del horario previsto.  
Se pedirá la ubicación y el motivo de la salida urgente.  
Queda todo registrado y se envía al canal correspondiente.

💰 *Adelanto*  
Permite registrar un adelanto indicando la cantidad exacta.  
Tras confirmarlo, se envía al canal y queda guardado para los resúmenes diario, semanal y mensual.

🚫 *Avisar ausencia*  
Registra que no trabajarás un día.  
Puedes elegir *hoy* o escribir una fecha futura en formato DD/MM/AAAA.  
No se permiten ausencias en días pasados.

🏖️ *Registrar vacaciones*  
Permite indicar un rango de días de vacaciones.  
Cada día se tiene en cuenta en los resúmenes.

📊 *Resumen*  
Muestra el *resumen del día actual*: entradas, salidas, horas trabajadas, ausencias, vacaciones y adelantos.  
Debes confirmar el resumen para que se envíe al canal.

📅 *Resumen mensual*  
Disponible solo el *día 1* de cada mes.  
Genera el resumen del *mes anterior* para cada empleado (horas trabajadas, días trabajados, ausencias, vacaciones y adelantos).  
Además, el sistema también puede generar un resumen mensual automático al final de mes.

📍 *Ubicación*  
Se solicita automáticamente al fichar *Entrada*, *Salida* y *Salida urgente*.  
En los mensajes al canal se incluye un enlace directo a Google Maps.

🎛️ *Menú principal*  
Usa /start o el botón 📋 *Menú* para ver las opciones principales del bot.

⏰ *Automatismos del sistema*  
• Recordatorios automáticos de entrada en diferentes horas de la mañana si aún no has fichado.  
• Aviso automático al administrador si no se ha fichado la entrada antes de la hora límite.  
• Resumen semanal automático con las horas trabajadas de la semana y el saldo respecto a las 40 horas semanales.

Si necesitas ayuda adicional, contacta con el administrador.`;

  await bot.sendMessage(chatId, ayudaTexto, { parse_mode: "Markdown" });
}

module.exports = { handleAyuda };
