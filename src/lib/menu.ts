// Botones del menú de inicio. El administrador cambia su orden en Ajustes › Orden del menú
import { Href } from 'expo-router';

import { C } from '@/constants/colores';

export interface Modulo { clave: string; titulo: string; detalle: string; ruta: Href; color: string; permisos: string[]; sinTurno?: boolean }

// Cada módulo aparece solo si el usuario tiene alguno de sus permisos
export const MODULOS: Modulo[] = [
  { clave: 'mesas', titulo: 'Mesas', detalle: 'Tomar órdenes, enviar comandas y cobrar', ruta: '/mesas', color: C.ocupada, permisos: ['pos.vender'] },
  { clave: 'venta', titulo: 'Venta rápida', detalle: 'Mostrador: cobrar sin mesa', ruta: '/venta', color: C.primario, permisos: ['pos.vender'] },
  { clave: 'comandas', titulo: 'Comandas enviadas', detalle: 'Las que enviaste en este turno: ver por mesa y reimprimir', ruta: '/comandas' as Href, color: '#DB2777', permisos: ['pos.vender'] },
  { clave: 'turno', titulo: 'Caja y turno', detalle: 'Ingresos, egresos, cierre y cambio de turno', ruta: '/turno', color: C.exito, permisos: ['caja.abrir', 'caja.cerrar', 'caja.movimientos', 'caja.pedir_movimientos'], sinTurno: true },
  { clave: 'monitor', titulo: 'Monitor de cajas', detalle: 'Cómo va el dinero de todas las cajas', ruta: '/monitor' as Href, color: '#047857', permisos: ['caja.historial'], sinTurno: true },
  { clave: 'ventas', titulo: 'Ventas', detalle: 'Historial, reimprimir y anular', ruta: '/ventas', color: '#7C3AED', permisos: ['pos.historial', 'pos.vender'] },
  { clave: 'clientes', titulo: 'Clientes', detalle: 'Crédito, lo que deben y abonos', ruta: '/clientes' as Href, color: '#1D4ED8', permisos: ['clientes.ver', 'clientes.gestionar', 'cuentas_cobrar.gestionar'] },
  { clave: 'pedidos', titulo: 'Pedidos especiales', detalle: 'Encargos con fecha de entrega y anticipo', ruta: '/pedidos' as Href, color: '#7C3AED', permisos: ['pedidos.gestionar'] },
  { clave: 'compras', titulo: 'Compras', detalle: 'Compras, proveedores y pagos', ruta: '/compras', color: C.marca, permisos: ['compras.gestionar', 'compras.ver', 'proveedores.gestionar', 'cuentas_pagar.gestionar'] },
  { clave: 'gastos', titulo: 'Gastos', detalle: 'Luz, gas, planilla y otros', ruta: '/gastos', color: C.aviso, permisos: ['gastos.registrar', 'gastos.ver', 'gastos.categorias'] },
  { clave: 'inventario', titulo: 'Inventario', detalle: 'Existencias, entradas, conteo físico y kárdex', ruta: '/inventario', color: C.libre, permisos: ['inventario.ver'], sinTurno: true },
  { clave: 'produccion', titulo: 'Producción', detalle: 'Lo horneado, las mermas y el resumen', ruta: '/produccion', color: '#B45309', permisos: ['produccion.registrar', 'produccion.ver', 'mermas.registrar'] },
  { clave: 'catalogo', titulo: 'Catálogo', detalle: 'Productos, recetas, extras y categorías', ruta: '/catalogo' as Href, color: '#4338CA', permisos: ['productos.gestionar', 'productos.ver', 'recetas.gestionar', 'mesas.configurar', 'catalogos.gestionar'], sinTurno: true },
  { clave: 'ajustes', titulo: 'Ajustes', detalle: 'Mesas y cocina, negocio, impresoras, usuarios y permisos', ruta: '/ajustes' as Href, color: '#4B5563', permisos: ['mesas.configurar', 'configuracion.gestionar', 'impresoras.gestionar', 'impresoras.errores', 'usuarios.gestionar', 'roles.gestionar'], sinTurno: true },
  { clave: 'resumen', titulo: 'Resumen del día', detalle: 'Ventas, lo más vendido y alertas', ruta: '/resumen', color: '#0F766E', permisos: ['dashboard.ver', 'reportes.ver'], sinTurno: true },
  { clave: 'asistente', titulo: 'Asistente', detalle: 'Pregúntale a la IA por ventas, utilidad y mermas', ruta: '/asistente' as Href, color: '#6D28D9', permisos: ['asistente.usar'], sinTurno: true },
  { clave: 'manuales', titulo: 'Manuales', detalle: 'Cómo se usa cada parte del sistema, paso a paso', ruta: '/manuales' as Href, color: '#0369A1', permisos: ['manuales.ver'], sinTurno: true },
];

/**
 * Los módulos en el orden guardado por el administrador. Los que no están en la lista
 * (uno nuevo que trae una actualización) van al final, en su orden de fábrica.
 */
export const ordenarModulos = (orden?: string[] | null): Modulo[] => {
  if (!orden?.length) return MODULOS;
  const pos = (m: Modulo) => { const i = orden.indexOf(m.clave); return i === -1 ? orden.length + MODULOS.indexOf(m) : i; };
  return [...MODULOS].sort((x, y) => pos(x) - pos(y));
};
