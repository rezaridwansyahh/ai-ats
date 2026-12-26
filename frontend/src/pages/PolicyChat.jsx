import { useEffect, useRef, useState } from 'react';
import { listChat, sendChat } from '@/api/policy-chat.api';
import PageHead from '@/components/attendance/PageHead';
import ChatMessage from '@/components/policy-chat/ChatMessage';
import ChatComposer from '@/components/policy-chat/ChatComposer';

const GREETING = 'Halo! Saya asisten HR. Saya menjawab dari dokumen perusahaan yang berlaku, beserta sumbernya.';
const errMsg = (e) => e.response?.data?.message || e.message;

export default function PolicyChat() {
  const [messages, setMessages] = useState(null);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const end = useRef(null);

  useEffect(() => {
    listChat()
      .then(({ data }) => setMessages(data.messages))
      .catch((e) => { setError(errMsg(e)); setMessages([]); });
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages, pending]);

  const send = async (content) => {
    setPending(content);
    setError('');
    try {
      const { data } = await sendChat(content);
      setMessages((prev) => [...prev, ...data.messages]);
      return true;
    } catch (e) {
      setError(errMsg(e));
      return false;
    } finally {
      setPending('');
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-6rem)] flex-col gap-4">
      <PageHead code="M2-01" title="Tanya HR" sub="Jawaban berdasarkan dokumen resmi perusahaan." />

      <div className="flex flex-1 flex-col gap-2.5">
        {!messages && <p className="text-sm text-muted-foreground">Memuat…</p>}
        {messages?.length === 0 && <ChatMessage role="assistant" content={GREETING} />}
        {messages?.map((m) => <ChatMessage key={m.id} {...m} />)}
        {pending && (
          <>
            <ChatMessage role="user" content={pending} />
            <ChatMessage role="assistant" content="Mencari di dokumen…" />
          </>
        )}
        <div ref={end} />
      </div>

      <ChatComposer disabled={!messages || !!pending} error={error} onSend={send} />
    </div>
  );
}