// Piezas de interfaz pensadas para el tacto (botones de al menos 48 px)
import { ReactNode, useEffect, useState } from 'react';
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet,
  Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';

import { Notificaciones } from '@/components/notificaciones';
import { C, radio } from '@/constants/colores';

type Variante = 'primario' | 'exito' | 'peligro' | 'neutro' | 'contorno';

const VARIANTES: Record<Variante, { fondo: string; texto: string; borde?: string }> = {
  primario: { fondo: C.primario, texto: '#fff' },
  exito: { fondo: C.exito, texto: '#fff' },
  peligro: { fondo: C.peligro, texto: '#fff' },
  neutro: { fondo: '#E5E7EB', texto: C.texto },
  contorno: { fondo: '#fff', texto: C.texto, borde: '#D1D5DB' },
};

export function Boton({ titulo, onPress, variante = 'primario', deshabilitado, cargando, estilo, chico }: {
  titulo: string; onPress: () => void; variante?: Variante; deshabilitado?: boolean; cargando?: boolean;
  estilo?: StyleProp<ViewStyle>; chico?: boolean;
}) {
  const v = VARIANTES[variante];
  const inactivo = deshabilitado || cargando;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactivo}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.boton,
        chico && s.botonChico,
        { backgroundColor: v.fondo, borderColor: v.borde ?? v.fondo, opacity: inactivo ? 0.45 : pressed ? 0.8 : 1 },
        estilo,
      ]}>
      {cargando
        ? <ActivityIndicator color={v.texto} />
        : <Text style={[s.botonTexto, chico && s.botonTextoChico, { color: v.texto }]}>{titulo}</Text>}
    </Pressable>
  );
}

export function Campo({ etiqueta, ...props }: TextInputProps & { etiqueta?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {etiqueta && <Text style={s.etiqueta}>{etiqueta}</Text>}
      <TextInput placeholderTextColor={C.tenue} {...props} style={[s.campo, props.style]} />
    </View>
  );
}

/** Campo de contraseña o PIN con el ojito para ver lo escrito. */
export function CampoSecreto({ etiqueta, ...props }: Omit<TextInputProps, 'secureTextEntry'> & { etiqueta?: string }) {
  const [ver, setVer] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {etiqueta && <Text style={s.etiqueta}>{etiqueta}</Text>}
      <View>
        <TextInput placeholderTextColor={C.tenue} autoCapitalize="none" {...props} secureTextEntry={!ver} style={[s.campo, { paddingRight: 56 }, props.style]} />
        <Pressable onPress={() => setVer((v) => !v)} hitSlop={6} style={s.ojo} accessibilityRole="button" accessibilityLabel={ver ? 'Ocultar' : 'Ver'}>
          <Ojo tachado={ver} />
        </Pressable>
      </View>
    </View>
  );
}

// Ojo dibujado (sin librería de íconos): tachado mientras se ve lo escrito, para ocultarlo
function Ojo({ tachado }: { tachado: boolean }) {
  return (
    <View style={s.ojoContorno}>
      <View style={s.ojoPupila} />
      {tachado && <View style={s.ojoRaya} />}
    </View>
  );
}

/** Ventana centrada sobre la pantalla. */
// Solo se cierra con su ✕ (o el botón Cancelar de cada ventana): tocar afuera únicamente
// esconde el teclado, y el botón atrás de Android no la cierra, para no perder lo escrito.
// soloConX queda por compatibilidad: ahora todas las ventanas se comportan así.
/**
 * Alto del teclado en Android. Dentro de un Modal la pantalla no se encoge al abrir el teclado,
 * así que la ventana sube a mano con este alto (en iOS lo hace KeyboardAvoidingView).
 */
function useTecladoAndroid() {
  const [alto, setAlto] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const abre = Keyboard.addListener('keyboardDidShow', (ev) => setAlto(ev.endCoordinates.height));
    const cierra = Keyboard.addListener('keyboardDidHide', () => setAlto(0));
    return () => { abre.remove(); cierra.remove(); };
  }, []);
  return alto;
}

export function Ventana({ visible, titulo, subtitulo, onCerrar, children, ancho = 520, pie }: {
  visible: boolean; titulo: string; subtitulo?: string; onCerrar: () => void; children: ReactNode; ancho?: number; pie?: ReactNode; soloConX?: boolean;
}) {
  const teclado = useTecladoAndroid();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => Keyboard.dismiss()} supportedOrientations={['portrait', 'landscape']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.velo, teclado > 0 && { paddingBottom: teclado + 8 }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => Keyboard.dismiss()} accessible={false} />
        <View style={[s.ventana, { maxWidth: ancho }]}>
          <View style={s.ventanaCabecera}>
            <View style={{ flex: 1 }}>
              <Text style={s.ventanaTitulo}>{titulo}</Text>
              {subtitulo && <Text style={s.suave}>{subtitulo}</Text>}
            </View>
            <Pressable onPress={onCerrar} hitSlop={12} accessibilityLabel="Cerrar"><Text style={s.cerrar}>✕</Text></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          {pie && <View style={s.ventanaPie}>{pie}</View>}
        </View>
        <Notificaciones />
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Teclado numérico táctil (montos, cantidades). */
export function Teclado({ onTecla, conPunto }: { onTecla: (t: string) => void; conPunto?: boolean }) {
  const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9', conPunto ? '.' : '', '0', '⌫'];
  return (
    <View style={s.teclado}>
      {teclas.map((t, i) => (
        <Pressable key={i} disabled={!t} onPress={() => onTecla(t)}
          style={({ pressed }) => [s.tecla, !t && { opacity: 0 }, pressed && { backgroundColor: '#E5E7EB' }]}>
          <Text style={s.teclaTexto}>{t}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Etiqueta({ texto, fondo, color }: { texto: string; fondo: string; color: string }) {
  return <Text style={[s.etiquetaEstado, { backgroundColor: fondo, color }]}>{texto}</Text>;
}

export function Cargando() {
  return <View style={s.centro}><ActivityIndicator size="large" color={C.primario} /></View>;
}

export const s = StyleSheet.create({
  boton: { minHeight: 52, borderRadius: radio, borderWidth: 1, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  botonChico: { minHeight: 44, paddingHorizontal: 12 },
  botonTexto: { fontSize: 16, fontWeight: '700' },
  botonTextoChico: { fontSize: 14, fontWeight: '600' },
  etiqueta: { fontSize: 14, fontWeight: '600', color: '#374151' },
  ojo: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 52, alignItems: 'center', justifyContent: 'center' },
  ojoContorno: { width: 26, height: 16, borderRadius: 13, borderWidth: 2, borderColor: C.suave, alignItems: 'center', justifyContent: 'center' },
  ojoPupila: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.suave },
  ojoRaya: { position: 'absolute', width: 30, height: 2, backgroundColor: C.suave, transform: [{ rotate: '-35deg' }] },
  campo: { minHeight: 50, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: radio, paddingHorizontal: 14, fontSize: 16, color: C.texto, backgroundColor: '#fff' },
  velo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  ventana: { width: '100%', maxHeight: '92%', backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 14 },
  ventanaCabecera: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  ventanaTitulo: { fontSize: 20, fontWeight: '700', color: C.texto },
  ventanaPie: { flexDirection: 'row', gap: 10 },
  cerrar: { fontSize: 22, color: C.suave, padding: 4 },
  suave: { color: C.suave, fontSize: 14 },
  error: { color: C.peligro, fontSize: 14, textAlign: 'center' },
  teclado: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  tecla: { width: '30%', height: 60, borderRadius: radio, backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: C.borde, alignItems: 'center', justifyContent: 'center' },
  teclaTexto: { fontSize: 24, fontWeight: '600', color: C.texto },
  etiquetaEstado: { fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden', alignSelf: 'flex-start' },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
