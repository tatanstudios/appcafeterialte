import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DocumentoRegistrado, type DocumentoRegistradoDatos } from '@/components/documentoRegistrado';
import { Encabezado } from '@/components/encabezado';
import { SelectorFecha } from '@/components/filtroFechas';
import { SelectBuscable } from '@/components/formulario';
import { ProveedorForm } from '@/components/proveedorForm';
import { Boton, Campo, Cargando, Ventana } from '@/components/ui';
import { C, radio } from '@/constants/colores';
import { mensajeError } from '@/lib/api';
import { avisar } from '@/lib/aviso';
import { cantidad as formatoCantidad, dinero, hoy, nuevoUuid } from '@/lib/formato';
import * as op from '@/lib/operaciones';
import { useSesion } from '@/lib/sesion';
import { sinTildes } from '@/lib/texto';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fechaLarga = (f: string) => `${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1]} ${f.slice(0, 4)}`;
// La fecha (AAAA-MM-DD) más unos días: el vencimiento se cuenta desde la fecha de la compra
const masDias = (f: string, dias: number) => {
  const d = new Date(Number(f.slice(0, 4)), Number(f.slice(5, 7)) - 1, Number(f.slice(8, 10)) + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// costo = lo que costó TODO lo que llegó de ese producto (10 Coca-Colas por $10): no se multiplica
interface Linea { clave: string; producto: op.ProductoCompra; unidadId: number | null; cantidad: string; costo: string }

const DOCUMENTOS = [['factura', 'Factura'], ['ccf', 'Crédito fiscal'], ['ticket', 'Ticket'], ['otro', 'Otro']] as const;

function Opciones<T extends string>({ valor, opciones, onCambiar }: { valor: T; opciones: readonly (readonly [T, string])[]; onCambiar: (v: T) => void }) {
  return (
    <View style={e.opciones}>
      {opciones.map(([v, texto]) => (
        <Pressable key={v} onPress={() => onCambiar(v)} style={[e.opcion, valor === v && e.opcionActiva]}>
          <Text style={[e.opcionTexto, valor === v && { color: '#fff' }]}>{texto}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// Registrar lo que se compró: entra al inventario y actualiza el costo promedio
export default function NuevaCompra() {
  const { cajaId, puede } = useSesion();
  const [proveedores, setProveedores] = useState<op.Proveedor[] | null>(null);
  const [catalogo, setCatalogo] = useState<Awaited<ReturnType<typeof op.getCatalogoCompras>> | null>(null);
  const [proveedorId, setProveedorId] = useState<number | null>(null);
  const [fechaCompra, setFechaCompra] = useState(hoy());
  // Sin «compras.completa» (el mesero): fecha de hoy, Crédito fiscal y solo productos del listado
  const completa = puede('compras.completa');
  const [documento, setDocumento] = useState<(typeof DOCUMENTOS)[number][0]>(completa ? 'ticket' : 'ccf');
  const [numero, setNumero] = useState('');
  const [condicion, setCondicion] = useState<'contado' | 'credito'>('contado');
  const [origen, setOrigen] = useState<'caja' | 'externo'>('caja');
  const [dias, setDias] = useState('');
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [totalFactura, setTotalFactura] = useState('');
  const [buscando, setBuscando] = useState<'producto' | 'proveedor' | null>(null);
  const [nuevoProveedor, setNuevoProveedor] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [registrada, setRegistrada] = useState<DocumentoRegistradoDatos | null>(null);
  const uuid = useRef(nuevoUuid());
  const eligePago = puede('pagos.fuera_de_caja');
  const pagoOrigen = eligePago ? origen : 'caja';

  useEffect(() => {
    Promise.all([op.getProveedores(), op.getCatalogoCompras()])
      .then(([p, c]) => { setProveedores(p); setCatalogo(c); })
      .catch((err) => avisar('No se pudo cargar', mensajeError(err)));
  }, []);

  const unidades = catalogo?.unidades ?? [];
  const factor = (id: number | null) => unidades.find((u) => u.id === id)?.factor_base ?? 1;

  // Lo que costaba antes cada unidad elegida (costo promedio del producto), solo como referencia
  const costoAnterior = (p: op.ProductoCompra, unidadId: number | null) => p.costo_unitario * factor(unidadId) / factor(p.unidad_medida_id);

  const agregar = (p: op.ProductoCompra) => {
    setLineas((ls) => [...ls, { clave: nuevoUuid(), producto: p, unidadId: p.unidad_medida_id, cantidad: '', costo: '' }]);
    setBuscando(null);
    setBusqueda('');
  };

  const cambiar = (clave: string, cambios: Partial<Linea>) => setLineas((ls) => ls.map((l) => (l.clave === clave ? { ...l, ...cambios } : l)));

  const total = Math.round(lineas.reduce((t, l) => t + Math.round(Number(l.costo || 0) * 100) / 100, 0) * 100) / 100;
  // Total impreso en la factura del proveedor: si no cuadra con lo digitado, algo está mal
  const factura = totalFactura.trim() === '' ? null : Number(totalFactura.replace(',', '.'));
  const diferencia = factura === null || !Number.isFinite(factura) ? 0 : Math.round((total - factura) * 100) / 100;
  const proveedor = proveedores?.find((p) => p.id === proveedorId);
  const diasNum = Math.floor(Number(dias));
  const diasValidos = dias.trim() !== '' && Number.isFinite(diasNum) && diasNum >= 0;

  // El plazo del proveedor es la propuesta; en cada compra se puede cambiar
  const elegirProveedor = (p: op.Proveedor) => {
    const plazo = p.dias_credito ?? 0;
    setProveedorId(p.id);
    setDias(String(plazo));
    setCondicion(completa && plazo > 0 ? 'credito' : 'contado');
    setBuscando(null);
  };

  const encontrados = useMemo(() => {
    const t = sinTildes(busqueda.trim());
    if (buscando === 'proveedor') return (proveedores ?? []).filter((p) => !t || sinTildes(p.nombre).includes(t));
    return (catalogo?.productos ?? []).filter((p) => !t || sinTildes(p.nombre).includes(t) || p.sku?.toLowerCase() === t).slice(0, 60);
  }, [busqueda, buscando, proveedores, catalogo]);

  const guardar = async () => {
    if (!proveedorId && condicion === 'credito') return avisar('Elige el proveedor', 'Para comprar al crédito hace falta saber a quién se le debe.');
    if (lineas.length === 0) return avisar('Agrega al menos un producto');
    if (lineas.some((l) => !(Number(l.cantidad) > 0))) return avisar('Falta la cantidad', 'Escribe cuánto llegó de cada producto.');
    if (lineas.some((l) => l.costo.trim() === '')) return avisar('Falta el costo', 'Escribe cuánto costó en total lo que llegó de cada producto.');
    if (diferencia !== 0) return avisar('El total no cuadra con la factura', `Lo digitado suma ${dinero(total)} y la factura dice ${dinero(factura ?? 0)}. Revisa cantidades y costos.`);
    if (condicion === 'credito' && !diasValidos) return avisar('Escribe en cuántos días vence la compra');
    if (condicion === 'contado' && pagoOrigen === 'caja' && !cajaId) return avisar('Elige la caja de esta tablet');
    setGuardando(true);
    try {
      const res = await op.registrarCompra({
        uuid: uuid.current, proveedor_id: proveedorId, fecha: completa ? fechaCompra : hoy(), tipo_documento: completa ? documento : 'ccf',
        numero_documento: numero.trim() || undefined, condicion,
        fecha_vencimiento: condicion === 'credito' ? masDias(fechaCompra, diasNum) : undefined,
        items: lineas.map((l) => ({ producto_id: l.producto.id, unidad_medida_id: l.unidadId, cantidad: Number(l.cantidad), costo_total: Number(l.costo || 0) })),
        pago: condicion === 'contado' ? { origen: pagoOrigen, caja_id: pagoOrigen === 'caja' ? cajaId ?? undefined : undefined } : undefined,
      });
      setRegistrada({
        tipo: 'compra', id: res.compra.id, numero: res.compra.numero, total: Number(res.compra.total),
        filas: [
          ['Proveedor', res.compra.proveedor ?? 'Sin proveedor'],
          ['Pago', condicion === 'credito' ? 'Crédito' : pagoOrigen === 'caja' ? 'Efectivo de la caja' : 'Fuera de caja'],
          ['Productos', String(lineas.length)],
        ],
      });
    } catch (err) {
      avisar('No se pudo registrar la compra', mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  if (!proveedores || !catalogo) return <Cargando />;

  return (
    <SafeAreaView style={e.pantalla} edges={['top', 'left', 'right', 'bottom']}>
      <Encabezado titulo="Nueva compra" subtitulo="Lo comprado entra al inventario con su costo" />
      {/* Con muchos productos el teclado tapaba los campos de abajo: la pantalla se achica
          al abrir el teclado y abajo queda espacio para subir hasta el último campo */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={e.contenido} keyboardShouldPersistTaps="handled" keyboardDismissMode="none">
        <View style={e.bloque}>
          <Text style={e.etiqueta}>Proveedor {condicion === 'contado' ? <Text style={e.suave}>(opcional)</Text> : null}</Text>
          <View style={e.fila}>
            <Pressable onPress={() => { setBusqueda(''); setBuscando('proveedor'); }} style={[e.selector, { flex: 1 }]}>
              <Text style={[e.selectorTexto, !proveedor && { color: C.tenue }]}>{proveedor?.nombre ?? (condicion === 'contado' ? 'Sin proveedor (toca para elegir)' : 'Elegir proveedor')}</Text>
            </Pressable>
            {proveedor && <Pressable onPress={() => { setProveedorId(null); setCondicion('contado'); }} hitSlop={8}><Text style={e.quitar}>Quitar</Text></Pressable>}
          </View>
          <Text style={e.etiqueta}>Fecha de la compra</Text>
          {completa ? <SelectorFecha valor={fechaCompra} onCambio={setFechaCompra} /> : <Opciones valor="hoy" opciones={[['hoy', 'Hoy']] as const} onCambiar={() => null} />}
          <Text style={e.etiqueta}>Documento</Text>
          {completa
            ? <Opciones valor={documento} opciones={DOCUMENTOS} onCambiar={setDocumento} />
            : <Opciones valor="ccf" opciones={[['ccf', 'Crédito fiscal']] as const} onCambiar={() => null} />}
          <Campo placeholder="Número del documento (opcional)" value={numero} onChangeText={setNumero} />
        </View>

        <View style={e.bloque}>
          <View style={e.fila}>
            <Text style={[e.etiqueta, { flex: 1 }]}>Productos ({lineas.length})</Text>
            <Boton chico titulo="+ Agregar producto" onPress={() => { setBusqueda(''); setBuscando('producto'); }} />
          </View>
          {lineas.map((l) => {
            const tipo = l.producto.unidad_tipo;
            const opcionesUnidad = unidades.filter((u) => !tipo || u.tipo === tipo);
            // El costo es el total de lo que llegó: se muestra a cuánto sale cada unidad (sin multiplicar)
            const elegida = unidades.find((u) => u.id === l.unidadId);
            const base = unidades.find((u) => u.id === l.producto.unidad_medida_id);
            const cant = Number(l.cantidad || 0);
            const sub = Number(l.costo || 0);
            const antes = costoAnterior(l.producto, l.unidadId);
            const enBase = elegida && base ? cant * elegida.factor_base / base.factor_base : cant;
            const abrevBase = base?.abreviatura ?? l.producto.unidad ?? '';
            const convierte = !!elegida && !!base && elegida.id !== base.id;
            return (
              <View key={l.clave} style={e.linea}>
                <View style={e.fila}>
                  <Text style={[e.lineaNombre, { flex: 1 }]}>{l.producto.nombre}</Text>
                  <Pressable onPress={() => setLineas((ls) => ls.filter((x) => x.clave !== l.clave))} hitSlop={8}><Text style={e.quitar}>Quitar</Text></Pressable>
                </View>
                {/* En qué viene: select con buscador («fardo», «quintal») */}
                <SelectBuscable opciones={opcionesUnidad.map((u) => ({ valor: u.id, texto: u.nombre }))} valor={l.unidadId}
                  onCambiar={(id) => cambiar(l.clave, { unidadId: id })}
                  placeholder="¿En qué unidad llegó?" buscarTexto="Buscar unidad (fardo, quintal, galón...)" />
                <View style={e.fila}>
                  <View style={{ flex: 1 }}><Campo etiqueta="Cantidad" value={l.cantidad} onChangeText={(v) => cambiar(l.clave, { cantidad: v })} keyboardType="decimal-pad" placeholder="¿Cuánto llegó?" style={!(Number(l.cantidad) > 0) ? { borderColor: C.peligro } : undefined} /></View>
                  <View style={{ flex: 1 }}><Campo etiqueta="Costo total ($)" value={l.costo} onChangeText={(v) => cambiar(l.clave, { costo: v })} keyboardType="decimal-pad"
                    placeholder="¿Cuánto costó todo?" selectTextOnFocus style={l.costo.trim() === '' ? { borderColor: C.peligro } : undefined} /></View>
                </View>
                <Text style={e.suave}>
                  {cant > 0 && sub > 0
                    ? `${formatoCantidad(cant)} ${elegida?.nombre ?? ''} por ${dinero(sub)} · sale a ${dinero(sub / cant)} c/${elegida?.nombre ?? 'u'}`
                    : 'Escribe cuánto llegó y cuánto costó todo eso (no se multiplica)'}
                  {antes > 0 ? ` · antes ${dinero(antes)} c/${elegida?.nombre ?? 'u'}` : ''}
                </Text>
                {convierte && (
                  <Text style={e.suave}>
                    {cant > 0 ? `= ${formatoCantidad(enBase)} ${abrevBase}` : `1 ${elegida?.nombre} = ${formatoCantidad(elegida!.factor_base / base!.factor_base)} ${abrevBase}`}
                    {sub > 0 && enBase > 0 ? ` · ${dinero(sub / enBase)} c/${abrevBase}` : ''}
                  </Text>
                )}
              </View>
            );
          })}
        </View>

        <View style={e.bloque}>
          <Text style={e.etiqueta}>Pago</Text>
          {/* Sin «compras.completa» (el mesero) la compra es de contado: no ve Crédito */}
          {completa && <Opciones valor={condicion} opciones={[['contado', 'Contado'], ['credito', 'Crédito']] as const} onCambiar={setCondicion} />}
          {condicion === 'credito' && (
            <View style={e.credito}>
              <View style={e.fila}>
                <View style={{ width: 140 }}><Campo etiqueta="Vence en (días)" value={dias} onChangeText={(v) => setDias(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" /></View>
                <View style={[e.opciones, { flex: 1, alignSelf: 'flex-end' }]}>
                  {[...new Set([proveedor?.dias_credito ?? 0, 5, 8, 15, 30].filter((n) => n > 0))].map((n) => (
                    <Pressable key={n} onPress={() => setDias(String(n))} style={[e.unidad, diasNum === n && diasValidos && e.opcionActiva]}>
                      <Text style={[e.opcionTexto, diasNum === n && diasValidos && { color: '#fff' }]}>{n} días</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <Text style={e.suave}>
                {diasValidos ? `Vence el ${fechaLarga(masDias(fechaCompra, diasNum))}` : 'Escribe los días de plazo'}
                {proveedor ? ` · plazo del proveedor: ${proveedor.dias_credito ?? 0} días` : ''}
              </Text>
            </View>
          )}
          {/* Sin «pagos.fuera_de_caja» (meseros): de contado siempre sale de la caja, en efectivo */}
          {condicion === 'contado' && (eligePago
            ? <Opciones valor={origen} opciones={[['caja', 'Sale de la caja'], ['externo', 'Fuera de caja (banco)']] as const} onCambiar={setOrigen} />
            : <Text style={e.lineaNombre}>Contado · Sale de la caja · Efectivo</Text>)}
          <View style={e.fila}>
            <Text style={[e.total, { flex: 1 }]}>Total</Text>
            <Text style={e.total}>{dinero(total)}</Text>
          </View>
          <Campo etiqueta="Total de la factura (para comparar)" value={totalFactura} onChangeText={setTotalFactura} keyboardType="decimal-pad" placeholder="Opcional" />
          {factura !== null && (diferencia === 0
            ? <Text style={{ color: C.exito, fontWeight: '600' }}>Cuadra con la factura</Text>
            : <Text style={{ color: C.peligro, fontWeight: '600' }}>No cuadra: diferencia de {dinero(Math.abs(diferencia))}. Revisa cantidades y costos.</Text>)}
          <Boton titulo="Registrar compra" variante="exito" cargando={guardando} onPress={guardar} />
        </View>
      </ScrollView>
      </KeyboardAvoidingView>

      <Ventana visible={!!buscando} titulo={buscando === 'proveedor' ? 'Elegir proveedor' : 'Agregar producto'} onCerrar={() => setBuscando(null)} ancho={560}>
        <TextInput style={e.buscar} value={busqueda} onChangeText={setBusqueda} placeholder="Buscar" placeholderTextColor={C.tenue} autoFocus />
        {buscando === 'proveedor' && puede('proveedores.gestionar') && (
          <Boton titulo="+ Nuevo proveedor" variante="contorno" onPress={() => { setBuscando(null); setNuevoProveedor(true); }} />
        )}
        <FlatList
          data={encontrados as (op.Proveedor | op.ProductoCompra)[]}
          keyExtractor={(x) => String(x.id)}
          scrollEnabled={false}
          contentContainerStyle={{ gap: 6 }}
          ListEmptyComponent={<Text style={e.suave}>{buscando === 'proveedor' ? 'Sin proveedores con ese nombre: toca «+ Nuevo proveedor».' : !completa && (catalogo?.productos.length ?? 0) === 0 ? 'Todavía no hay productos en el listado de compras. El administrador los agrega con el botón «Listado» en Compras.' : 'Sin resultados'}</Text>}
          renderItem={({ item }) => (
            <Pressable style={e.resultado} onPress={() => {
              if (buscando === 'proveedor') elegirProveedor(item as op.Proveedor); else agregar(item as op.ProductoCompra);
            }}>
              <Text style={e.lineaNombre}>{item.nombre}</Text>
              {'unidad' in item && <Text style={e.suave}>{item.unidad ?? ''} · costo {dinero(item.costo_unitario)}</Text>}
              {'saldo' in item && item.saldo > 0 && <Text style={e.suave}>Se le debe {dinero(item.saldo)}</Text>}
            </Pressable>
          )}
        />
      </Ventana>

      <DocumentoRegistrado documento={registrada} cajaId={cajaId}
        onCerrar={() => {
          setRegistrada(null);
          if (router.canGoBack()) router.back();
          else router.replace('/compras');
        }} />

      <ProveedorForm visible={nuevoProveedor} proveedor={null} onCerrar={() => setNuevoProveedor(false)}
        onGuardado={(p) => {
          setNuevoProveedor(false);
          setProveedores((l) => [...(l ?? []), { id: p.id, nombre: p.nombre, dias_credito: p.dias_credito, saldo: p.saldo }]);
          elegirProveedor({ id: p.id, nombre: p.nombre, dias_credito: p.dias_credito, saldo: p.saldo });
        }} />
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: C.fondo },
  // paddingBottom: espacio para subir el último campo por encima del teclado
  contenido: { padding: 16, paddingBottom: 320, gap: 14, maxWidth: 820, width: '100%', alignSelf: 'center' },
  bloque: { backgroundColor: '#fff', borderRadius: radio, borderWidth: 1, borderColor: C.borde, padding: 14, gap: 10 },
  etiqueta: { fontSize: 15, fontWeight: '700', color: C.texto },
  suave: { fontSize: 13, color: C.suave },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  selector: { minHeight: 50, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: radio, paddingHorizontal: 14, justifyContent: 'center' },
  selectorTexto: { fontSize: 16, color: C.texto },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcion: { minHeight: 46, paddingHorizontal: 14, borderRadius: radio, borderWidth: 1, borderColor: '#D1D5DB', justifyContent: 'center' },
  opcionActiva: { backgroundColor: C.primario, borderColor: C.primario },
  opcionTexto: { fontSize: 15, fontWeight: '600', color: C.texto },
  unidad: { minHeight: 40, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: '#D1D5DB', justifyContent: 'center' },
  linea: { borderWidth: 1, borderColor: C.borde, borderRadius: radio, padding: 10, gap: 8 },
  lineaNombre: { fontSize: 16, fontWeight: '700', color: C.texto },
  credito: { gap: 6 },
  quitar: { color: C.peligro, fontWeight: '600' },
  total: { fontSize: 22, fontWeight: '800', color: C.texto },
  buscar: { height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: radio, paddingHorizontal: 14, fontSize: 16, color: C.texto },
  resultado: { padding: 12, borderRadius: radio, borderWidth: 1, borderColor: C.borde, gap: 2 },
});
