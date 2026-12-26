'use client';
import { useText } from '@/lib/app';
const MSG = [['Something went wrong', 'صار خطأ', 'خطایی رخ داد', 'Bir sorun oluştu'], ['Try again', 'حاول مرة ثانية', 'دوباره تلاش کنید', 'Tekrar deneyin']] as const;
export default function Failed({ reset }: { reset: () => void }) { const { l } = useText(); return <div className="wrap pt-44 pb-40"><h1>{l(MSG[0])}</h1><button type="button" className="btn gold mt-8" onClick={reset}>{l(MSG[1])}</button></div>; }
