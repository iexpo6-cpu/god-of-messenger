import React, { useEffect } from 'react';
import { X, ExternalLink } from 'lucide-react';

/**
 * 시작 화면 아래의 개인정보처리방침 · 이용약관 · 문의 창.
 * 내용은 이 게임이 실제로 다루는 데이터 기준으로 작성:
 * - 저장 데이터·API 키는 이용자 브라우저(IndexedDB·localStorage)에 보관
 * - 구글 로그인(Firebase 인증) 시 이용자 본인의 구글 드라이브에 백업
 * - AI 기능은 이용자가 넣은 Gemini API 키로 Google에 요청
 * - '차원 교신' 공유 코드를 만들 때만 공유할 캐릭터·아이템 데이터를 서버에 올림
 */
export type LegalDocId = 'privacy' | 'terms' | 'contact';

/** 문의 창구 (바꾸려면 여기만 고치면 된다) */
export const CONTACT_ISSUES_URL = 'https://github.com/iexpo6-cpu/god-of-messenger/issues';
const EFFECTIVE_DATE = '2026년 12월 7일';

const H = ({ children }: { children: React.ReactNode }) => (
    <h3 className="text-sm font-extrabold text-amber-200 mt-5 mb-1.5">{children}</h3>
);
const P = ({ children }: { children: React.ReactNode }) => <p className="text-[13px] leading-relaxed text-slate-300">{children}</p>;
const UL = ({ children }: { children: React.ReactNode }) => (
    <ul className="list-disc pl-5 space-y-1 text-[13px] leading-relaxed text-slate-300">{children}</ul>
);

const PrivacyDoc = () => (
    <>
        <P>
            「신의 사자 RPG」(이하 '게임')는 이용자의 개인정보를 소중히 여기며, 게임을 즐기는 데 꼭 필요한 정보만 다룹니다.
            이 방침은 게임이 어떤 정보를 어디에 보관하고 어떻게 쓰는지 설명합니다.
        </P>

        <H>1. 처리하는 정보</H>
        <UL>
            <li><b>게임 저장 데이터</b>: 캐릭터·동료·진행 기록 등. 이용자의 브라우저(IndexedDB·localStorage)에만 저장됩니다.</li>
            <li><b>AI API 키</b>: 이용자가 직접 입력한 Gemini API 키. 이용자의 브라우저(localStorage)에만 저장되며 게임 운영자에게 전송되지 않습니다.</li>
            <li><b>구글 계정 정보(선택)</b>: 구글 로그인을 하면 이메일 주소·표시 이름·프로필 사진이 로그인 상태 표시에 쓰입니다.</li>
            <li><b>공유 데이터(선택)</b>: '차원 교신' 등에서 공유 코드를 만들 때 공유하기로 한 캐릭터·아이템 데이터.</li>
        </UL>

        <H>2. 이용 목적</H>
        <UL>
            <li>게임 진행 상태의 저장과 불러오기</li>
            <li>AI가 만들어 내는 이야기·대사 등 게임 내 AI 기능 제공</li>
            <li>이용자가 원할 때 클라우드(구글 드라이브) 백업·복원</li>
            <li>이용자가 만든 공유 코드로 다른 이용자에게 캐릭터·아이템 전달</li>
        </UL>

        <H>3. 외부 서비스로 보내는 정보</H>
        <UL>
            <li><b>Google Gemini API</b>: AI 기능을 쓸 때 게임 상황 설명(캐릭터 이름·상태·대화 내용 등)이 이용자의 API 키로 Google에 전송됩니다. 처리 방식은 Google의 약관과 개인정보처리방침을 따릅니다.</li>
            <li><b>Google 로그인(Firebase 인증)·Google 드라이브</b>: 클라우드 백업 시 저장 데이터가 <b>이용자 본인의 구글 드라이브</b>에 올라갑니다. 게임 운영자는 이용자의 드라이브 내용을 볼 수 없습니다.</li>
            <li><b>공유 코드 서버(Firebase·Supabase)</b>: 공유 코드를 만들 때만 공유할 데이터가 올라가며, 코드를 아는 사람은 누구나 그 데이터를 불러올 수 있습니다.</li>
        </UL>

        <H>4. 보관 기간과 삭제</H>
        <UL>
            <li>브라우저에 저장된 데이터는 이용자가 게임에서 지우거나 브라우저의 사이트 데이터를 삭제할 때까지 남습니다.</li>
            <li>구글 드라이브 백업은 이용자가 드라이브에서 직접 지울 수 있습니다.</li>
            <li>공유 코드 데이터는 공유를 위해 서버에 남아 있으며(일부는 정해진 기간이 지나면 만료), 지우고 싶다면 문의로 요청할 수 있습니다.</li>
        </UL>

        <H>5. 이용자의 권리</H>
        <P>
            이용자는 언제든 자신의 저장 데이터를 확인·내보내기·삭제할 수 있고, 구글 로그인을 해제하거나 API 키를 지울 수 있습니다.
            그 밖의 열람·정정·삭제 요청은 '문의'로 보내 주세요.
        </P>

        <H>6. 아동의 개인정보</H>
        <P>게임은 별도로 회원 가입을 받지 않으며, 만 14세 미만 아동이 구글 로그인·공유 기능을 쓸 때는 보호자의 동의를 받아 주세요.</P>

        <H>7. 쿠키·분석 도구</H>
        <P>게임은 광고나 이용 분석을 위한 추적 도구를 쓰지 않습니다. 로그인 유지에 필요한 저장소만 사용합니다.</P>

        <H>8. 방침의 변경</H>
        <P>이 방침이 바뀌면 시작 화면의 이 창에서 알립니다.</P>
        <P>시행일: {EFFECTIVE_DATE}</P>
    </>
);

const TermsDoc = () => (
    <>
        <H>제1조 (목적)</H>
        <P>이 약관은 「신의 사자 RPG」(이하 '게임')를 이용하는 데 필요한 이용자와 운영자의 권리·의무를 정합니다.</P>

        <H>제2조 (서비스 내용)</H>
        <UL>
            <li>게임은 웹 브라우저에서 즐기는 무료 롤플레잉 게임입니다.</li>
            <li>AI 기능은 이용자가 직접 발급한 Gemini API 키로 동작하며, API 사용에 따른 요금·한도는 이용자와 Google 사이의 약관을 따릅니다.</li>
            <li>클라우드 백업은 이용자 본인의 구글 드라이브를 이용합니다.</li>
        </UL>

        <H>제3조 (저장 데이터)</H>
        <UL>
            <li>저장 데이터는 이용자의 브라우저에 보관되므로, 브라우저 데이터 삭제·기기 변경 시 사라질 수 있습니다. 중요한 진행은 파일 내보내기나 클라우드 백업을 권장합니다.</li>
            <li>게임 업데이트로 예전 저장 데이터의 일부 수치나 내용이 조정될 수 있습니다.</li>
        </UL>

        <H>제4조 (이용자의 의무)</H>
        <UL>
            <li>다른 사람의 API 키·계정을 무단으로 쓰지 않습니다.</li>
            <li>공유 코드·직접 올린 그림 등에 다른 사람의 권리를 침해하거나 불쾌감을 주는 내용을 넣지 않습니다.</li>
            <li>게임이나 공유 서버에 비정상적인 부하를 주거나 취약점을 악용하지 않습니다.</li>
        </UL>

        <H>제5조 (AI가 만든 내용)</H>
        <P>
            게임 속 일부 이야기·대사는 AI가 그때그때 만들어 내므로 사실과 다르거나 예상과 다른 내용이 나올 수 있습니다.
            게임 속 내용은 허구이며 실제 인물·단체·사건과 관계가 없습니다.
        </P>

        <H>제6조 (서비스의 변경·중단)</H>
        <P>운영자는 게임의 내용을 바꾸거나 개선할 수 있으며, 점검·외부 서비스 장애 등으로 일부 기능이 잠시 멈출 수 있습니다.</P>

        <H>제7조 (책임의 한계)</H>
        <P>
            게임은 무료로 제공되며, 브라우저 데이터 삭제·외부 서비스(Google 등)의 장애·이용자의 API 키 관리 소홀로 생긴 손해에 대해서는
            법령이 허용하는 범위에서 책임을 지지 않습니다.
        </P>

        <H>제8조 (약관의 변경)</H>
        <P>약관이 바뀌면 시작 화면의 이 창에서 알리며, 바뀐 뒤에도 게임을 계속 이용하면 변경에 동의한 것으로 봅니다.</P>
        <P>시행일: {EFFECTIVE_DATE}</P>
    </>
);

const ContactDoc = () => (
    <>
        <P>버그 제보, 건의, 개인정보 관련 요청은 아래 창구로 보내 주세요. 확인하는 대로 답변드립니다.</P>
        <a
            href={CONTACT_ISSUES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-amber-300/30 bg-amber-500/10 hover:bg-amber-500/20 px-4 py-3 transition-colors"
        >
            <span>
                <span className="block text-sm font-extrabold text-amber-100">GitHub 이슈로 문의하기</span>
                <span className="block text-[11px] text-slate-400 break-all">{CONTACT_ISSUES_URL}</span>
            </span>
            <ExternalLink size={16} className="text-amber-200 shrink-0" />
        </a>

        <H>문의할 때 적어 주시면 좋은 것</H>
        <UL>
            <li>어떤 화면에서 무엇을 했을 때 생긴 일인지</li>
            <li>사용한 기기·브라우저 (예: 아이폰 사파리, 윈도우 크롬)</li>
            <li>가능하면 화면 캡처</li>
        </UL>

        <H>주의</H>
        <UL>
            <li>API 키, 비밀번호, 저장 데이터 전체 등 민감한 정보는 공개 게시판에 올리지 마세요.</li>
            <li>공유 코드 데이터 삭제를 요청할 때는 해당 공유 코드를 함께 적어 주세요.</li>
        </UL>
    </>
);

const TITLES: Record<LegalDocId, string> = {
    privacy: '개인정보처리방침',
    terms: '이용약관',
    contact: '문의',
};

interface Props {
    doc: LegalDocId;
    onClose: () => void;
    onSwitch: (doc: LegalDocId) => void;
}

const LegalDocModal: React.FC<Props> = ({ doc, onClose, onSwitch }) => {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="game-overlay fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px]" onClick={onClose}>
            <div
                className="w-full sm:w-[92vw] sm:max-w-[560px] max-h-[88vh] flex flex-col bg-slate-900/95 border border-amber-200/15 rounded-t-2xl sm:rounded-2xl shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-200"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-2 px-5 pt-4 pb-3 border-b border-white/10">
                    <div className="flex gap-1 overflow-x-auto">
                        {(Object.keys(TITLES) as LegalDocId[]).map(id => (
                            <button
                                key={id}
                                onClick={() => onSwitch(id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                                    id === doc ? 'bg-amber-500/20 text-amber-100 border border-amber-300/40' : 'text-slate-400 hover:text-slate-200 border border-transparent'
                                }`}
                            >
                                {TITLES[id]}
                            </button>
                        ))}
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0" title="닫기 (Esc)">
                        <X size={18} />
                    </button>
                </div>
                <div className="overflow-y-auto px-5 py-4 pb-8">
                    <h2 className="text-lg font-extrabold text-white mb-2">{TITLES[doc]}</h2>
                    {doc === 'privacy' && <PrivacyDoc />}
                    {doc === 'terms' && <TermsDoc />}
                    {doc === 'contact' && <ContactDoc />}
                </div>
            </div>
        </div>
    );
};

export default LegalDocModal;
