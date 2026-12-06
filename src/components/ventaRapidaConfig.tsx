import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Boton, Ventana } from '@/components/ui';
import { C, radio } from '@/constants/colores';
import { mensajeError } from '@/lib/api';
import { avisar } from '@/lib/aviso';
import { dinero } from '@/lib/formato';
import * as op from '@/lib/operaciones';
import { sinTildes } from '@/lib/texto';

/**
 * El administrador elige qué sale en Venta rápida: categorías completas (lo nuevo de esa
 * categoría aparece solo) y productos sueltos. Sin nada elegido se ve todo el menú.
 * Mesas no cambia: siempre muestra todo.
 */
export function VentaRapidaConfig({ visible, productos, categorias, actual, onCerrar, onGuardado }: {
  visible: boolean;
  productos: op.ProductoPos[];
  categorias: { id: number; nombre: string }[];
  actual: op.VentaRapidaConfig | undefined;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  // Se monta al abrir: arranca con lo guardado
  const [cats, setCats] = useState<number[]>(() => actual?.categorias ?? []);
  const [prods, setProds] = useState<number[]>(() => actual?.productos ?? []);
  const [busqueda, setBusqueda] = useState('');
  const [guardando, setGuardando] = useState(false);

  const alternar = (lista: number[], id: number) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]);
  const porCategoria = (p: op.ProductoPos) => p.categorias.some((c) => cats.includes(c));

  const visibles = useMemo(() => {
    const t = sinTildes(busqueda.trim());
    return productos.filter((p) => !t || sinTildes(p.nombre).includes(t));
  }, [productos, busqueda]);

  const cuantos = productos.filter((p) => porCategoria(p) || prods.includes(p.id)).length;
  const todo = cats.length === 0 && prods.length === 0;

  const guardar = async (datos: op.VentaRapidaConfig) => {
    setGuardando(true);
    try {
      const r = await op.guardarVentaRapida(datos);
      avisar(r.message);
      onGuardado();
      onCerrar();
    } catch (err) {
      avisar('No se pudo guardar', mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Ventana visible={visible} titulo="Productos de venta rápida" ancho={640} soloConX onCerrar={onCerrar}
      subtitulo={todo ? 'Ahora se ve todo el menú' : `Se verán ${cuantos} producto(s)`}
      pie={
        <View style={e.pie}>
          <Boton titulo="Mostrar todo el menú" variante="contorno" estilo={{ flex: 1 }} deshabilitado={guardando} onPress={() => guardar({ categorias: [], productos: [] })} />
          <Boton titulo="Guardar" estilo={{ flex: 1 }} cargando={guardando} onPress={() => guardar({ categorias: cats, productos: prods })} />
        </View>
      }>
      <Text style={e.ayuda}>Elige categorías completas (lo nuevo de esa categoría aparece solo) o productos sueltos. Mesas sigue mostrando todo el menú.</Text>

      <Text style={e.seccion}>CATEGORÍAS COMPLETAS</Text>
      <View style={e.chips}>
        {categorias.map((c) => {
          const activa = cats.includes(c.id);
          return (
            <Pressable key={c.id} onPress={() => setCats(alternar(cats, c.id))} style={[e.chip, activa && e.chipActivo]}>
              <Text style={[e.chipTexto, activa && { color: '#fff' }]}>{activa ? '✓ ' : ''}{c.nombre}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={e.seccion}>PRODUCTOS SUELTOS</Text>
      <TextInput style={e.buscar} value={busqueda} onChangeText={setBusqueda} placeholder="Buscar producto" placeholderTextColor={C.tenue} />
      {visibles.map((p) => {
        const incluido = porCategoria(p);
        const marcado = incluido || prods.includes(p.id);
        return (
          <Pressable key={p.id} disabled={incluido} onPress={() => setProds(alternar(prods, p.id))} style={[e.fila, marcado && e.filaMarcada]}>
            <View style={[e.check, marcado && e.checkMarcado]}>{marcado && <Text style={e.checkTexto}>✓</Text>}</View>
            <View style={{ flex: 1 }}>
              <Text style={e.nombre}>{p.nombre}</Text>
              {incluido && <Text style={e.suave}>Incluido por su categoría</Text>}
            </View>
            <Text style={e.suave}>{dinero(p.precio)}</Text>
          </Pressable>
        );
      })}
    </Ventana>
  );
}

const e = StyleSheet.create({
  ayuda: { fontSize: 14, color: C.suave },
  seccion: { fontSize: 12, fontWeight: '700', color: C.suave, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 16, height: 44, justifyContent: 'center', borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: C.borde },
  chipActivo: { backgroundColor: C.primario, borderColor: C.primario },
  chipTexto: { fontWeight: '600', color: C.texto },
  buscar: { height: 46, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: radio, paddingHorizontal: 14, fontSize: 16, backgroundColor: '#fff', color: C.texto },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 12, borderRadius: radio, borderWidth: 1, borderColor: C.borde },
  filaMarcada: { borderColor: C.primario, backgroundColor: '#EFF6FF' },
  check: { width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center' },
  checkMarcado: { backgroundColor: C.primario, borderColor: C.primario },
  checkTexto: { color: '#fff', fontWeight: '800' },
  nombre: { fontSize: 15, fontWeight: '600', color: C.texto },
  suave: { fontSize: 13, color: C.suave },
  pie: { flex: 1, flexDirection: 'row', gap: 10 },
});
