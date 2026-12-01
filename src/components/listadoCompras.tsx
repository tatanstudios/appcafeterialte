// Listado de compras: el administrador marca los productos que puede comprar quien no tiene
// «compras.completa» (el mesero). Solo esos le salen en «+ Agregar producto» de Nueva compra.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Boton, Cargando, Ventana } from '@/components/ui';
import { C, radio } from '@/constants/colores';
import { mensajeError } from '@/lib/api';
import { avisar } from '@/lib/aviso';
import { notificar } from '@/lib/notificacion';
import * as op from '@/lib/operaciones';
import { sinTildes } from '@/lib/texto';

export function VentanaListadoCompras({ visible, onCerrar }: { visible: boolean; onCerrar: () => void }) {
  const [productos, setProductos] = useState<op.ProductoListadoCompras[] | null>(null);
  const [elegidos, setElegidos] = useState<Set<number>>(new Set());
  const [buscar, setBuscar] = useState('');
  const [soloElegidos, setSoloElegidos] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!visible) return;
    op.getListadoCompras()
      .then((r) => { setProductos(r.productos); setElegidos(new Set(r.productos.filter((p) => p.en_listado).map((p) => p.id))); })
      .catch((err) => { avisar('No se pudo cargar el listado', mensajeError(err)); onCerrar(); });
  }, [visible, onCerrar]);

  const cerrar = () => {
    setBuscar('');
    setSoloElegidos(false);
    setProductos(null);
    onCerrar();
  };

  const visibles = useMemo(() => {
    const t = sinTildes(buscar.trim());
    return (productos ?? []).filter((p) => (!soloElegidos || elegidos.has(p.id))
      && (!t || sinTildes(`${p.nombre} ${p.categorias.join(' ')}`).includes(t)));
  }, [productos, buscar, soloElegidos, elegidos]);

  const cambiar = (id: number) => setElegidos((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  const guardar = async () => {
    setGuardando(true);
    try {
      await op.guardarListadoCompras([...elegidos]);
      notificar('Listado de compras guardado');
      cerrar();
    } catch (err) {
      avisar('No se pudo guardar', mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Ventana visible={visible} titulo="Listado de compras" ancho={620} onCerrar={cerrar}
      subtitulo="Los productos marcados son los que el mesero puede agregar en Nueva compra"
      pie={<Boton titulo={`Guardar (${elegidos.size} en el listado)`} variante="exito" cargando={guardando} onPress={guardar} deshabilitado={!productos} />}>
      {!productos ? <Cargando /> : (
        <View style={{ gap: 10 }}>
          <TextInput style={e.buscar} value={buscar} onChangeText={setBuscar} placeholder="Buscar producto o categoría" placeholderTextColor={C.tenue}
            autoCorrect={false} />
          <View style={e.fila}>
            {([[false, `Todos (${productos.length})`], [true, `En el listado (${elegidos.size})`]] as const).map(([v, texto]) => (
              <Pressable key={String(v)} onPress={() => setSoloElegidos(v)} style={[e.chip, soloElegidos === v && e.chipActivo]}>
                <Text style={[e.chipTexto, soloElegidos === v && { color: '#fff' }]}>{texto}</Text>
              </Pressable>
            ))}
          </View>
          <ScrollView style={{ maxHeight: 420 }} nestedScrollEnabled keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6 }}>
            {visibles.map((p) => {
              const si = elegidos.has(p.id);
              return (
                <Pressable key={p.id} onPress={() => cambiar(p.id)} style={({ pressed }) => [e.renglon, si && e.renglonSi, pressed && { opacity: 0.8 }]}
                  accessibilityRole="checkbox" accessibilityState={{ checked: si }}>
                  <View style={[e.check, si && e.checkSi]}><Text style={e.checkMarca}>{si ? '✓' : ''}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={e.nombre}>{p.nombre}</Text>
                    {(p.categorias.length > 0 || !!p.unidad) && (
                      <Text style={e.suave}>{[p.categorias.join(', '), p.unidad].filter(Boolean).join(' · ')}</Text>
                    )}
                  </View>
                </Pressable>
              );
            })}
            {visibles.length === 0 && <Text style={e.suave}>{soloElegidos ? 'Todavía no hay productos en el listado.' : 'Ningún producto coincide.'}</Text>}
          </ScrollView>
        </View>
      )}
    </Ventana>
  );
}

const e = StyleSheet.create({
  buscar: { height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: radio, paddingHorizontal: 14, fontSize: 16, color: C.texto },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: C.borde, backgroundColor: '#fff' },
  chipActivo: { backgroundColor: C.texto, borderColor: C.texto },
  chipTexto: { fontWeight: '600', color: C.texto },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radio, borderWidth: 1, borderColor: C.borde, backgroundColor: '#fff' },
  renglonSi: { borderColor: C.primario, backgroundColor: '#EFF6FF' },
  check: { width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center' },
  checkSi: { backgroundColor: C.primario, borderColor: C.primario },
  checkMarca: { color: '#fff', fontWeight: '800' },
  nombre: { fontSize: 15, fontWeight: '700', color: C.texto },
  suave: { fontSize: 13, color: C.suave },
});
