/*
 * Textos que llegan de fuera (servidor, ESPN) y se traducen al pintarlos con
 * `t(variable)`. Se apuntan aquí para que la prueba exija su traducción.
 */
import { m } from '.';

export const DYNAMIC = [
  // Errores que escribe el servidor
  m('Sin conexión con el servidor'), m('El servidor no ha podido hacerlo'), m('Como mucho 11 titulares'),
  m('El capitán tiene que ser titular'), m('El pronóstico de este partido ya está cerrado'), m('Es tu propio jugador'),
  m('Escribe un nombre'), m('Ese jugador no es de un rival'), m('Ese jugador no es tuyo'), m('Ese jugador ya no está en el mercado'),
  m('Formación no válida'), m('La liga está llena'), m('La puja mínima es el precio de salida'), m('No hay ninguna liga con ese código'),
  m('No perteneces a esa liga'), m('No se admiten más usuarios'), m('No tienes saldo para esa puja'), m('No tienes saldo para eso'),
  m('No tienes saldo para la cláusula'), m('Ese jugador no es tuyo'), m('Ya tienes un escudo puesto'), m('Ese jugador ha estado protegido hace poco'), m('Ese jugador tiene el escudo puesto'), m('Ya has cobrado el premio de hoy'), m('Esta jornada no tiene preguntas'), m('Las preguntas de esta jornada ya están cerradas'), m('Respuesta no válida'), m('Partido desconocido'), m('Pon un nombre a la liga'), m('Precio no válido'),
  m('Sesión no válida'), m('Sobran jugadores en una línea para esa formación'), m('Solo puedes alinear jugadores tuyos'),
  m('Tu comodín de esta jornada ya está jugado'), m('Tu plantilla está llena'), m('Ya estás en 10 ligas'),
  m('Competición desconocida'), m('Esa competición todavía no tiene jugadores'),
  // Errores del chat
  m('El mensaje debe tener entre 1 y 300 caracteres'), m('Espera un momento antes de escribir otra vez'),
  m('Demasiados mensajes: prueba más tarde'), m('No puedes borrar ese mensaje'),
  m('Solo el creador puede borrar la liga'),
  // Cuentas con correo
  m('Correo o contraseña incorrectos'), m('Ya hay una cuenta con ese correo'), m('Confirma tu correo antes de entrar'),
  m('La contraseña es demasiado débil'), m('La contraseña nueva tiene que ser distinta'), m('Ese correo no vale'),
  m('Se han enviado demasiados correos: prueba más tarde'), m('Demasiados intentos: prueba más tarde'),
  m('Ahora mismo no se admiten cuentas nuevas'), m('El enlace ha caducado: pide otro'), m('No se ha podido: inténtalo otra vez'),
  m('Inicia sesión primero'),
  // Puestos
  m('POR'), m('DEF'), m('MED'), m('DEL'),
  // Motivos de los puntos del fantasy
  m('Más de 60 minutos'), m('Ha jugado'), m('Gol'), m('Asistencia'), m('Portería a cero'), m('Penalti parado'),
  m('Penalti fallado'), m('Doble amarilla'), m('Tarjeta roja'), m('Tarjeta amarilla'), m('Gol en propia'),
  m('Rendimiento (calculado por la app)'),
  m('60 minutos o más'), m('Gol de penalti'), m('Pase clave'), m('Tiros a puerta'), m('Regates'), m('Paradas'),
  m('Recuperaciones'), m('Despejes'), m('Goles encajados'), m('Pérdidas'), m('Penalti cometido'),
  // Directo
  m('Descanso'), m('Posesión'), m('Tiros'), m('A puerta'), m('Córners'), m('Faltas'), m('Fueras de juego'),
  m('Paradas'), m('Amarillas'), m('Rojas'),
  // Racha de la tabla: ganado, empatado, perdido
  m('G'), m('E'), m('P'),
  // Países sin código propio
  m('Inglaterra'), m('Escocia'), m('Gales'), m('Irlanda del Norte'), m('Alemania Federal'), m('URSS'), m('Unión Soviética'),
];
