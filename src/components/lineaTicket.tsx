// Renglón del ticket (Venta rápida y Mesas): categoría, producto y total a la izquierda;
// a la derecha las unidades y el bote para borrar. Tocarlo abre la ventana para modificarlo
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { C, radio } from '@/constants/colores';
import { cantidad as numero, dinero } from '@/lib/formato';

export function LineaTicket({ categoria, nombre, total, cantidad, unidad, children, onPress, onLongPress, onBorrar, elegida, apagada }: {
  categoria?: string | null;
  nombre: string;
  total: number;
  cantidad: number;
  unidad?: string | null;
  children?: ReactNode; // extras, nota, estado de la comanda...
  onPress?: () => void;
  onLongPress?: () => void;
  onBorrar?: () => void; // sin él no sale el bote (lo ya cobrado)
  elegida?: boolean;
  apagada?: boolean;
}) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={400} disabled={!onPress && !onLongPress}
      style={({ pressed }) => [e.linea, elegida && e.elegida, apagada && { opacity: 0.5 }, pressed && { opacity: 0.8 }]}>
      <View style={{ flex: 1, gap: 3 }}>
        {!!categoria && <Text style={e.categoria} numberOfLines={1}>{categoria}</Text>}
        <Text style={e.nombre}>{nombre}</Text>
        {children}
        <Text style={e.total}>Total: {dinero(total)}</Text>
      </View>
      <View style={e.derecha}>
        <Text style={e.unidades}>{numero(cantidad)}{unidad && unidad !== 'u' ? ` ${unidad}` : 'u'}</Text>
        {onBorrar && (
          <Pressable onPress={onBorrar} hitSlop={10} style={({ pressed }) => [e.borrar, pressed && { opacity: 0.6 }]} accessibilityLabel={`Borrar ${nombre}`}>
            <Bote />
          </Pressable>
        )}
      </View>
    </Pressable>
  );
}

// Bote de basura dibujado (sin librería de íconos: funciona con la actualización OTA)
function Bote() {
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={e.asa} />
      <View style={e.tapa} />
      <View style={e.cuerpo}>
        <View style={e.raya} /><View style={e.raya} /><View style={e.raya} />
      </View>
    </View>
  );
}

const ROJO = C.peligro;
const e = StyleSheet.create({
  linea: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radio, borderWidth: 1, borderColor: C.borde, backgroundColor: '#fff' },
  elegida: { borderColor: C.primario, backgroundColor: '#EFF6FF' },
  categoria: { fontSize: 13, color: C.suave },
  nombre: { fontSize: 16, fontWeight: '600', color: C.texto },
  total: { fontSize: 14, fontWeight: '700', color: C.texto, marginTop: 2 },
  derecha: { alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, minWidth: 48 },
  unidades: { fontSize: 16, fontWeight: '700', color: C.texto },
  borrar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  asa: { width: 8, height: 3, borderTopLeftRadius: 2, borderTopRightRadius: 2, borderWidth: 2, borderBottomWidth: 0, borderColor: ROJO },
  tapa: { width: 22, height: 3, borderRadius: 1, backgroundColor: ROJO },
  cuerpo: { width: 17, height: 19, marginTop: 1, borderWidth: 2, borderTopWidth: 0, borderColor: ROJO, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, flexDirection: 'row', justifyContent: 'space-evenly', paddingVertical: 3 },
  raya: { width: 2, backgroundColor: ROJO, borderRadius: 1 },
});
