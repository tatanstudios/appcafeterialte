// Después de registrar una compra o un gasto: número, total y de dónde salió el dinero, como
// al cobrar una venta. Se queda abierta hasta tocar «Cerrar» (ni tocar fuera ni el botón
// atrás la cierran).
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/ui';
import { C } from '@/constants/colores';
import { mensajeError } from '@/lib/api';
import { avisar } from '@/lib/aviso';
import { dinero } from '@/lib/formato';
import * as op from '@/lib/operaciones';

export interface DocumentoRegistradoDatos {
  tipo: 'compra' | 'gasto';
  id: number;
  numero: string;
  total: number;
  filas: [string, string][]; // [«Proveedor», «Distribuidora X»]
}

export function DocumentoRegistrado({ documento, cajaId, onCerrar }: {
  documento: DocumentoRegistradoDatos | null; cajaId: number | null; onCerrar: () => void;
}) {
  const [imprimiendo, setImprimiendo] = useState(false);
  const [impresa, setImpresa] = useState(false);

  const imprimir = async (doc: DocumentoRegistradoDatos, copia: boolean) => {
    setImprimiendo(true);
    try {
      const pedir = doc.tipo === 'compra' ? op.imprimirCompra : op.imprimirGasto;
      const r = await pedir(doc.id, cajaId, { copia });
      if (!r.impreso) avisar('No se imprimió', r.message);
      else setImpresa(true);
    } catch (err) {
      avisar('No se pudo imprimir', mensajeError(err));
    } finally {
      setImprimiendo(false);
    }
  };

  // Al registrarse se imprime el ticket solo, como al cobrar una venta; el botón saca copias
  const clave = documento ? `${documento.tipo}-${documento.id}` : null;
  useEffect(() => {
    if (!documento) return;
    let vigente = true;
    const pedir = documento.tipo === 'compra' ? op.imprimirCompra : op.imprimirGasto;
    pedir(documento.id, cajaId, { copia: false })
      .then((r) => {
        if (!vigente) return;
        if (r.impreso) setImpresa(true);
        else avisar('No se imprimió', r.message);
      })
      .catch((err) => { if (vigente) avisar('No se pudo imprimir', mensajeError(err)); });
    return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  if (!documento) return null;

  const cerrar = () => {
    setImpresa(false);
    onCerrar();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => undefined} supportedOrientations={['portrait', 'landscape']}>
      <View style={e.velo}>
        <View style={e.ventana}>
          <Text style={e.registrada}>{documento.tipo === 'compra' ? 'Compra registrada' : 'Gasto registrado'}</Text>
          <Text style={e.numero}>{documento.numero}</Text>
          <Text style={e.etiqueta}>Total</Text>
          <Text style={e.total}>{dinero(documento.total)}</Text>
          <View style={e.detalle}>
            {documento.filas.map(([k, v]) => (
              <View key={k} style={e.fila}><Text style={e.texto}>{k}</Text><Text style={[e.texto, e.valor]}>{v}</Text></View>
            ))}
          </View>
          <View style={e.botones}>
            <Boton estilo={{ flex: 1 }} titulo={impresa ? 'Imprimir otra vez' : 'Imprimir ticket'} variante="contorno" cargando={imprimiendo} onPress={() => imprimir(documento, impresa)} />
            <Boton estilo={{ flex: 1 }} titulo="Cerrar" onPress={cerrar} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const e = StyleSheet.create({
  velo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  ventana: { width: '100%', maxWidth: 440, backgroundColor: '#fff', borderRadius: 18, padding: 24, gap: 8, alignItems: 'stretch' },
  registrada: { textAlign: 'center', fontSize: 13, fontWeight: '800', color: C.exito, textTransform: 'uppercase' },
  numero: { textAlign: 'center', fontSize: 22, fontWeight: '800', color: C.texto },
  etiqueta: { textAlign: 'center', fontSize: 15, color: C.suave, marginTop: 6 },
  total: { textAlign: 'center', fontSize: 56, fontWeight: '800', color: C.texto },
  detalle: { marginTop: 8, borderTopWidth: 1, borderColor: C.borde, paddingTop: 8, gap: 4 },
  fila: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  texto: { fontSize: 15, color: C.texto },
  valor: { fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  botones: { flexDirection: 'row', gap: 10, marginTop: 14 },
});
