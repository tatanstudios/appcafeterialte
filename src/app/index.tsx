import { Redirect } from 'expo-router';

import { useSesion } from '@/lib/sesion';

// Lleva al primer paso que falte: servidor → inicio de sesión → menú. La caja no es
// obligatoria al entrar: desde el menú se va a Caja para elegirla y abrir el turno.
export default function Inicio() {
  const { servidor, usuario } = useSesion();

  if (!servidor) return <Redirect href="/servidor" />;
  if (!usuario) return <Redirect href="/login" />;
  return <Redirect href="/inicio" />;
}
