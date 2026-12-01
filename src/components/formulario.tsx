// Piezas de formulario táctiles: opciones en botones y renglones con interruptor
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { C, radio } from '@/constants/colores';
import { sinTildes } from '@/lib/texto';

/** Una o varias opciones como botones grandes (clase, unidad, categorías...). */
export function Opciones<T extends string | number>({ opciones, valor, onCambiar, multiple }: {
  opciones: { valor: T; texto: string }[];
  valor: T | T[] | null;
  onCambiar: (v: T) => void;
  multiple?: boolean;
}) {
  const activo = (v: T) => (multiple ? (valor as T[]).includes(v) : valor === v);
  return (
    <View style={e.chips}>
      {opciones.map((o) => (
        <Pressable key={String(o.valor)} onPress={() => onCambiar(o.valor)} style={[e.chip, activo(o.valor) && e.chipActivo]}>
          <Text style={[e.chipTexto, activo(o.valor) && { color: '#fff' }]}>{multiple && activo(o.valor) ? '✓ ' : ''}{o.texto}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * Select con buscador: un campo con lo elegido; al tocarlo se despliega debajo un buscador y la
 * lista (sin abrir otra ventana). Para listas largas como las unidades de medida.
 */
export function SelectBuscable<T extends string | number>({ opciones, valor, onCambiar, placeholder = 'Elegir...', buscarTexto = 'Buscar...' }: {
  opciones: { valor: T; texto: string; detalle?: string }[];
  valor: T | null;
  onCambiar: (v: T) => void;
  placeholder?: string;
  buscarTexto?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [buscar, setBuscar] = useState('');
  const elegida = opciones.find((o) => o.valor === valor);
  const t = sinTildes(buscar.trim());
  const coinciden = t ? opciones.filter((o) => sinTildes(`${o.texto} ${o.detalle ?? ''}`).includes(t)) : opciones;

  return (
    <View style={{ gap: 6 }}>
      <Pressable onPress={() => setAbierto((v) => !v)} style={[e.select, abierto && { borderColor: C.primario }]}
        accessibilityRole="button" accessibilityLabel={elegida ? `Elegido: ${elegida.texto}` : placeholder}>
        <View style={{ flex: 1 }}>
          <Text style={[e.titulo, !elegida && { color: C.tenue, fontWeight: '500' }]}>{elegida?.texto ?? placeholder}</Text>
          {elegida?.detalle ? <Text style={e.detalle}>{elegida.detalle}</Text> : null}
        </View>
        <Text style={e.flecha}>{abierto ? '▲' : '▼'}</Text>
      </Pressable>
      {abierto && (
        <View style={e.lista}>
          <TextInput style={e.buscar} value={buscar} onChangeText={setBuscar} placeholder={buscarTexto} placeholderTextColor={C.tenue}
            autoCorrect={false} autoCapitalize="none" autoFocus />
          <ScrollView style={{ maxHeight: 260 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {coinciden.map((o) => (
              <Pressable key={String(o.valor)} onPress={() => { onCambiar(o.valor); setBuscar(''); setAbierto(false); }}
                style={({ pressed }) => [e.item, o.valor === valor && e.itemElegido, pressed && { opacity: 0.7 }]}>
                <Text style={[e.titulo, o.valor === valor && { color: C.primario }]}>{o.texto}</Text>
                {o.detalle ? <Text style={e.detalle}>{o.detalle}</Text> : null}
              </Pressable>
            ))}
            {coinciden.length === 0 && <Text style={[e.nota, { padding: 10 }]}>Ninguna coincide con «{buscar.trim()}».</Text>}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

/**
 * Como Opciones, pero con buscador cuando son muchas (unidades de medida): se escribe «fardo» o
 * «lb» y quedan solo las que coinciden. Con pocas opciones se ven todas como botones.
 */
export function OpcionesBuscables<T extends string | number>({ opciones, valor, onCambiar, placeholder = 'Buscar...', hasta = 6 }: {
  opciones: { valor: T; texto: string; detalle?: string }[];
  valor: T | null;
  onCambiar: (v: T) => void;
  placeholder?: string;
  hasta?: number; // con más opciones que esto sale el buscador
}) {
  const [buscar, setBuscar] = useState('');
  if (opciones.length <= hasta) return <Opciones opciones={opciones} valor={valor} onCambiar={onCambiar} />;

  const t = sinTildes(buscar.trim());
  const elegida = opciones.find((o) => o.valor === valor);
  const coinciden = t ? opciones.filter((o) => sinTildes(`${o.texto} ${o.detalle ?? ''}`).includes(t)) : opciones;
  // Sin buscar: la elegida primero y unas cuantas más
  const visibles = (t ? coinciden : [...(elegida ? [elegida] : []), ...opciones.filter((o) => o !== elegida)]).slice(0, 8);
  const faltan = coinciden.length - visibles.length;

  return (
    <View style={{ gap: 8 }}>
      <TextInput style={e.buscar} value={buscar} onChangeText={setBuscar} placeholder={placeholder} placeholderTextColor={C.tenue}
        autoCorrect={false} autoCapitalize="none" />
      <Opciones opciones={visibles.map((o) => ({ valor: o.valor, texto: o.detalle ? `${o.texto} · ${o.detalle}` : o.texto }))}
        valor={valor} onCambiar={(v) => { onCambiar(v); setBuscar(''); }} />
      {!!t && coinciden.length === 0 && <Text style={e.nota}>Ninguna coincide con «{buscar.trim()}».</Text>}
      {faltan > 0 && <Text style={e.nota}>{t ? `${faltan} más: escribe un poco más.` : `Hay ${faltan} más: escribe para buscarlas.`}</Text>}
    </View>
  );
}

/** Explicación larga: párrafos y ejemplos con título. */
export type Ayuda = ({ texto: string } | { ejemplo: string; lineas: string[] })[];

/** Renglón con título, explicación y un interruptor; con `ayuda` muestra un botón «?» que despliega ejemplos. */
export function Interruptor({ titulo, detalle, valor, onCambiar, deshabilitado, ayuda }: {
  titulo: string; detalle?: string; valor: boolean; onCambiar: (v: boolean) => void; deshabilitado?: boolean; ayuda?: Ayuda;
}) {
  const [verAyuda, setVerAyuda] = useState(false);
  return (
    <View style={[e.renglon, e.renglonColumna, deshabilitado && { opacity: 0.5 }]}>
      <Pressable onPress={() => !deshabilitado && onCambiar(!valor)} style={e.fila}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={e.fila}>
            <Text style={e.titulo}>{titulo}</Text>
            {ayuda ? (
              <Pressable onPress={() => setVerAyuda((v) => !v)} hitSlop={10} accessibilityLabel={`Qué hace: ${titulo}`}
                style={[e.ayudaBoton, verAyuda && e.ayudaBotonActivo]}>
                <Text style={[e.ayudaSigno, verAyuda && { color: '#fff' }]}>?</Text>
              </Pressable>
            ) : null}
          </View>
          {detalle ? <Text style={e.detalle}>{detalle}</Text> : null}
        </View>
        <Switch value={valor} onValueChange={onCambiar} disabled={deshabilitado} trackColor={{ true: C.exito, false: '#D1D5DB' }} thumbColor="#fff" />
      </Pressable>
      {ayuda && verAyuda ? (
        <View style={e.ayudaCaja}>
          {ayuda.map((b, i) => ('texto' in b ? (
            <Text key={i} style={e.ayudaTexto}>{b.texto}</Text>
          ) : (
            <View key={i} style={e.ejemplo}>
              <Text style={[e.ayudaTexto, { fontWeight: '700' }]}>{b.ejemplo}</Text>
              {b.lineas.map((l, j) => <Text key={j} style={e.ayudaTexto}>{l}</Text>)}
            </View>
          )))}
        </View>
      ) : null}
    </View>
  );
}

export function Seccion({ titulo }: { titulo: string }) {
  return <Text style={e.seccion}>{titulo}</Text>;
}

const e = StyleSheet.create({
  buscar: { height: 46, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: radio, paddingHorizontal: 14, fontSize: 15, backgroundColor: '#fff', color: C.texto },
  select: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: radio, backgroundColor: '#fff' },
  flecha: { fontSize: 13, color: C.suave },
  lista: { gap: 8, padding: 8, borderWidth: 1, borderColor: C.borde, borderRadius: radio, backgroundColor: '#F9FAFB' },
  item: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8 },
  itemElegido: { backgroundColor: '#EFF6FF' },
  nota: { fontSize: 12, color: C.suave },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, minHeight: 44, justifyContent: 'center', borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: C.borde },
  chipActivo: { backgroundColor: C.texto, borderColor: C.texto },
  chipTexto: { fontWeight: '600', color: C.texto },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radio, borderWidth: 1, borderColor: C.borde, backgroundColor: '#fff' },
  titulo: { fontSize: 15, fontWeight: '700', color: C.texto },
  detalle: { fontSize: 13, color: C.suave },
  seccion: { fontSize: 15, fontWeight: '800', color: C.texto, marginTop: 6 },
  renglonColumna: { flexDirection: 'column', alignItems: 'stretch' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ayudaBoton: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center' },
  ayudaBotonActivo: { backgroundColor: C.primario, borderColor: C.primario },
  ayudaSigno: { fontSize: 12, fontWeight: '800', color: C.suave },
  ayudaCaja: { marginTop: 10, gap: 8, backgroundColor: '#EFF6FF', borderRadius: 8, padding: 10 },
  ayudaTexto: { fontSize: 13, lineHeight: 19, color: '#1E3A8A' },
  ejemplo: { gap: 4, backgroundColor: '#fff', borderRadius: 6, borderWidth: 1, borderColor: '#DBEAFE', padding: 8 },
});
