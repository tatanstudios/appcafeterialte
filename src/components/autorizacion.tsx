// Ventana global "Código de seguridad": se abre sola cuando una acción pide autorización
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Boton, Teclado, Ventana } from '@/components/ui';
import { C } from '@/constants/colores';
import { registrarVentanaAutorizacion, SolicitudAutorizacion } from '@/lib/autorizacion';

// El código de seguridad tiene de 4 a 8 números (PUT /me/codigo-seguridad)
const LARGO_MAXIMO = 8;

/**
 * Anular un gasto o una comanda, cancelar lo que ya se envió o dar más descuento del
 * permitido: el administrador escribe su código de seguridad (no el PIN con el que
 * entra a la app) en esta tablet, y la acción se completa.
 */
export function AutorizacionGlobal() {
  const [solicitud, setSolicitud] = useState<SolicitudAutorizacion | null>(null);
  const [codigo, setCodigo] = useState('');
  const resolver = useRef<((v: string | null) => void) | null>(null);

  useEffect(() => {
    registrarVentanaAutorizacion((s) => new Promise((resolve) => {
      resolver.current?.(null);
      resolver.current = resolve;
      setCodigo('');
      setSolicitud(s);
    }));
    return () => registrarVentanaAutorizacion(null);
  }, []);

  const cerrar = (valor: string | null) => {
    resolver.current?.(valor);
    resolver.current = null;
    setSolicitud(null);
    setCodigo('');
  };

  const tecla = (t: string) => setCodigo((c) => (t === '⌫' ? c.slice(0, -1) : c.length < LARGO_MAXIMO ? c + t : c));

  return (
    <Ventana visible={!!solicitud} titulo="Código de seguridad" subtitulo={solicitud?.mensaje} onCerrar={() => cerrar(null)} ancho={420}
      pie={
        <>
          <Boton estilo={{ flex: 1 }} titulo="Cancelar" variante="contorno" onPress={() => cerrar(null)} />
          <Boton estilo={{ flex: 1 }} titulo="Autorizar" onPress={() => cerrar(codigo.trim())} deshabilitado={codigo.trim().length < 4} />
        </>
      }>
      <Text style={e.ayuda}>Que el administrador escriba su código de seguridad (no es el PIN para entrar).</Text>
      {solicitud?.invalido && <Text style={e.error}>El código no sirvió. Inténtalo de nuevo.</Text>}
      <View style={e.puntos}>
        {Array.from({ length: Math.max(4, codigo.length) }).map((_, i) => (
          <View key={i} style={[e.punto, i < codigo.length && e.puntoLleno]} />
        ))}
      </View>
      <Teclado onTecla={tecla} />
    </Ventana>
  );
}

const e = StyleSheet.create({
  ayuda: { color: C.suave, textAlign: 'center' },
  error: { color: C.peligro, fontWeight: '600' },
  puntos: { flexDirection: 'row', justifyContent: 'center', gap: 14, paddingVertical: 8 },
  punto: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: C.borde },
  puntoLleno: { backgroundColor: C.texto, borderColor: C.texto },
});
