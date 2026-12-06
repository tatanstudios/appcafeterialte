// «Por comprar»: lo que quedó en su mínimo o por debajo. Sale siempre; si el negocio permite
// vender sin existencia, sale en gris con la explicación (las existencias pueden no ser reales)
import { StyleSheet, Text, View } from 'react-native';

import { C, radio } from '@/constants/colores';
import { cantidad } from '@/lib/formato';

export type ProductoPorComprar = { producto_id: number; producto: string; unidad: string | null; stock_actual: number; stock_minimo: number };

export const AVISO_STOCK_NEGATIVO =
  'El negocio permite vender sin existencia, así que lo que marca el sistema puede no ser real (puede quedar en negativo). Tome esta lista solo como guía y revise antes de comprar.';

export function PorComprar({ productos, stockNegativo, titulo = 'Por comprar' }: {
  productos: ProductoPorComprar[];
  stockNegativo?: boolean;
  titulo?: string;
}) {
  const gris = !!stockNegativo;
  return (
    <View style={[e.caja, gris && e.cajaGris]}>
      <Text style={[e.titulo, gris && { color: C.suave }]}>{titulo}</Text>
      {gris && <Text style={e.aviso}>{AVISO_STOCK_NEGATIVO}</Text>}
      {productos.length === 0 && <Text style={[e.texto, { color: gris ? C.suave : C.exito }]}>Nada bajo el mínimo</Text>}
      {productos.map((p) => (
        <View key={p.producto_id} style={e.linea}>
          <Text style={[e.texto, gris && { color: C.suave }, { flex: 1 }]}>{p.producto}</Text>
          <Text style={[e.texto, { color: gris ? C.tenue : C.aviso }]}>
            hay {cantidad(p.stock_actual)} {p.unidad ?? ''} · mín {cantidad(p.stock_minimo)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const e = StyleSheet.create({
  caja: { backgroundColor: '#fff', borderRadius: radio, borderWidth: 1, borderColor: C.borde, padding: 14, gap: 8 },
  cajaGris: { backgroundColor: '#F3F4F6' },
  titulo: { fontSize: 17, fontWeight: '700', color: C.texto },
  aviso: { fontSize: 13, color: C.suave, fontStyle: 'italic' },
  linea: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  texto: { fontSize: 15, color: C.texto },
});
