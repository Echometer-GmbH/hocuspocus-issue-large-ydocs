import {useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent} from "react";
import {HocuspocusProvider, HocuspocusProviderWebsocket} from "@hocuspocus/provider";
import {IndexeddbPersistence} from "y-indexeddb";
import * as Y from "yjs";

type ConnectionStatus = "disconnected" | "connecting" | "connected";

type Props = {
    docId: string;
    endpoint: string;
};

const BULK_UPDATE_COUNT = 2_000;
const BULK_PAYLOAD_SIZE = 1024;
const CHARSET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

const randomChunk = (length: number) => {
    let result = "";
    for (let i = 0; i < length; i += 1) {
        const randomIndex = Math.floor(Math.random() * CHARSET.length);
        result += CHARSET.charAt(randomIndex);
    }
    return result;
};

const generateBulkUpdates = (text: Y.Text) => {
    let needsNewline = text.length > 0;

    for (let i = 0; i < BULK_UPDATE_COUNT; i += 1) {
        const prefix = needsNewline ? "\n" : "";
        needsNewline = true;

        const payload = `[bulk-${(i + 1).toString().padStart(4, "0")}] ${randomChunk(BULK_PAYLOAD_SIZE)}`;
        // Each insert without wrapping in a transaction emits its own update, inflating the doc history.
        text.insert(text.length, `${prefix}${payload}`);
    }
};

export function CollaborativeEditor({docId, endpoint}: Props) {
    const [status, setStatus] = useState<ConnectionStatus>("connecting");
    const [content, setContent] = useState("");
    const [isGenerating, setIsGenerating] = useState(false);

    const docRef = useRef<Y.Doc | null>(null);
    const textRef = useRef<Y.Text | null>(null);

    useEffect(() => {
        setStatus("connecting");
        setContent("");

        const doc = new Y.Doc();
        const text = doc.getText("content");

        docRef.current = doc;
        textRef.current = text;

        const provider = new HocuspocusProvider({
            name: docId,
            document: doc,
            websocketProvider: new HocuspocusProviderWebsocket({
                url: endpoint,
                autoConnect: true,
                onClose: (data) => {
                    if (data.event.code === 4403) {
                        console.warn('Websocket closed 4403, indicating outdated schema. Need to reload', data)
                    }
                },
                onStatus: (data) => {
                    console.log(`WS Status`, data.status)
                },
            })
        });
        provider.attach()

        const persistence = new IndexeddbPersistence(`hocuspocus-${docId}`, doc);
        persistence.once("synced", () => {
            setContent(text.toString());
        });

        const handleStatus = (event: { status: ConnectionStatus }) => {
            setStatus(event.status);
        };

        provider.on("status", handleStatus);

        const updateText = () => {
            setContent(text.toString());
        };

        text.observe(updateText);
        updateText();

        return () => {
            provider.off("status", handleStatus);
            provider.destroy();
            text.unobserve(updateText);
            doc.destroy();

            docRef.current = null;
            textRef.current = null;
            persistence.destroy();
        };
    }, [docId, endpoint]);

    const textLength = useMemo(() => content.length, [content]);

    const emitBulkUpdates = useCallback(async () => {
        const text = textRef.current;
        if (!text) {
            return;
        }

        setIsGenerating(true);
        await new Promise<void>(resolve => {
            setTimeout(() => resolve(), 0);
        });

        try {
            generateBulkUpdates(text);
        } finally {
            setIsGenerating(false);
        }
    }, []);

    const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
        const text = textRef.current;
        const doc = docRef.current;

        if (!text || !doc) {
            setContent(event.target.value);
            return;
        }

        doc.transact(() => {
            text.delete(0, text.length);
            text.insert(0, event.target.value);
        });
    };

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-sm text-white/60">
                <div>
                    <span className="text-white/80 font-medium">Document:</span>{" "}
                    <code className="bg-white/10 px-1.5 py-0.5 rounded">{docId}</code>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-white/80 font-medium">Status:</span>
                    <span
                        className={
                            status === "connected"
                                ? "text-emerald-400"
                                : status === "connecting"
                                    ? "text-amber-300"
                                    : "text-rose-300"
                        }
                    >
            {status}
          </span>
                </div>
            </div>
            <div className="flex justify-end">
                <button
                    type="button"
                    onClick={emitBulkUpdates}
                    disabled={status !== "connected" || isGenerating}
                    className="rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-sm font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-40 hover:bg-white/20"
                >
                    {isGenerating ? "Generating…" : `Generate ${BULK_UPDATE_COUNT.toLocaleString()} updates`}
                </button>
            </div>
            {/*<textarea*/}
            {/*  value={content}*/}
            {/*  onChange={handleChange}*/}
            {/*  placeholder="Start typing to sync this document..."*/}
            {/*  className="min-h-[280px] w-full resize-y rounded-xl border border-white/15 bg-black/60 px-4 py-3 text-base text-white shadow-inner focus:outline-none focus:ring-2 focus:ring-emerald-400"*/}
            {/*/>*/}
            <div className="text-right text-xs text-white/40">{textLength} characters</div>
        </div>
    );
}
