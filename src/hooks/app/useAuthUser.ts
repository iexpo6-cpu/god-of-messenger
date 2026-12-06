/**
 * 구글 로그인 상태 구독 (App.tsx에서 옮김).
 * Firebase 인증 상태를 구독해 현재 사용자와 로딩 여부를 돌려준다. 동작은 옮기기 전과 같다.
 */
import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../../services/firebase';

export const useAuthUser = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setIsAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  return { currentUser, setCurrentUser, isAuthLoading, setIsAuthLoading };
};
