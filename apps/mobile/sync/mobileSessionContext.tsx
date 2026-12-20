import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type {
  Exercise,
  ExerciseInput,
  Template,
  TemplateExercise,
  TemplateInput,
  Workout,
  WorkoutSet,
  WorkoutSetInput,
} from '@reps/shared';
import {
  LOCAL_OFFLINE_USER_ID,
  mobileRepository,
} from '../db/sqliteRepository';
import { getMobileSupabaseClient } from './supabaseClient';
import { SupabaseSyncTransport } from './supabaseTransport';
import { SyncEngine } from './syncEngine';
import type { SyncCycleResult, SyncQueueItem } from './types';

const transport = new SupabaseSyncTransport();
const syncEngine = new SyncEngine(mobileRepository, transport);

interface MobileDataContextValue {
  ready: boolean;
  userEmail: string | null;
  userId: string;
  exercises: Exercise[];
  templates: Array<Template & { items: TemplateExercise[] }>;
  workouts: Array<Workout & { is_synced: boolean }>;
  workoutSets: WorkoutSet[];
  pendingQueueItems: SyncQueueItem[];
  pendingQueueCount: number;
  lastSyncResult: SyncCycleResult | null;
  syncing: boolean;
  pickedExerciseId: string | null;
  setPickedExerciseId: (exerciseId: string | null) => void;
  refreshLocalData: () => Promise<void>;
  triggerSync: () => Promise<void>;
  recoverDatabase: () => Promise<void>;
  createExercise: (input: ExerciseInput) => Promise<Exercise>;
  createTemplate: (input: TemplateInput) => Promise<Template>;
  deleteTemplate: (templateId: string) => Promise<void>;
  startWorkoutSession: (
    title: string,
    templateId: string | null
  ) => Promise<Workout>;
  recordWorkoutSet: (params: {
    id?: string;
    workoutId: string;
    exerciseId: string;
    position: number;
    input: WorkoutSetInput;
  }) => Promise<WorkoutSet>;
  deleteWorkoutSet: (setId: string) => Promise<void>;
  completeWorkoutSession: (workoutId: string) => Promise<void>;
  deleteWorkoutSession: (workoutId: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const MobileDataContext = createContext<MobileDataContextValue | null>(null);

export function MobileDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string>(LOCAL_OFFLINE_USER_ID);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [templates, setTemplates] = useState<
    Array<Template & { items: TemplateExercise[] }>
  >([]);
  const [workouts, setWorkouts] = useState<
    Array<Workout & { is_synced: boolean }>
  >([]);
  const [workoutSets, setWorkoutSets] = useState<WorkoutSet[]>([]);
  const [pendingQueueItems, setPendingQueueItems] = useState<SyncQueueItem[]>(
    []
  );
  const [lastSyncResult, setLastSyncResult] =
    useState<SyncCycleResult | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [pickedExerciseId, setPickedExerciseId] = useState<string | null>(null);

  const refreshLocalData = useCallback(async () => {
    const [exList, tplList, wList, sList, queue] = await Promise.all([
      mobileRepository.listExercises(),
      mobileRepository.listTemplates(),
      mobileRepository.listWorkouts(),
      mobileRepository.listAllWorkoutSets(),
      mobileRepository.getPendingQueueItems(),
    ]);
    setExercises(exList);
    setTemplates(tplList);
    setWorkouts(wList);
    setWorkoutSets(sList);
    setPendingQueueItems(queue);
  }, []);

  const triggerSync = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await syncEngine.runSyncCycle();
      setLastSyncResult(res);
      await refreshLocalData();
    } finally {
      setSyncing(false);
    }
  }, [refreshLocalData]);

  useEffect(() => {
    (async () => {
      const client = getMobileSupabaseClient();
      if (client) {
        const { data } = await client.auth.getUser();
        if (data.user) {
          setUserId(data.user.id);
          setUserEmail(data.user.email ?? null);
        }
      }
      await refreshLocalData();
      setReady(true);
      await triggerSync();
    })();
  }, [refreshLocalData, triggerSync]);

  const recoverDatabase = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await syncEngine.recoverCorruptedDatabase();
      setLastSyncResult(res);
      await refreshLocalData();
    } finally {
      setSyncing(false);
    }
  }, [refreshLocalData]);

  const createExercise = useCallback(
    async (input: ExerciseInput) => {
      const created = await mobileRepository.createCustomExercise(
        input,
        userId
      );
      await refreshLocalData();
      void triggerSync();
      return created;
    },
    [userId, refreshLocalData, triggerSync]
  );

  const createTemplate = useCallback(
    async (input: TemplateInput) => {
      const created = await mobileRepository.createTemplate(input, userId);
      await refreshLocalData();
      void triggerSync();
      return created;
    },
    [userId, refreshLocalData, triggerSync]
  );

  const deleteTemplate = useCallback(
    async (templateId: string) => {
      await mobileRepository.softDeleteTemplate(templateId);
      await refreshLocalData();
      void triggerSync();
    },
    [refreshLocalData, triggerSync]
  );

  const startWorkoutSession = useCallback(
    async (title: string, templateId: string | null) => {
      const w = await mobileRepository.startWorkout({
        title,
        templateId,
        userId,
      });
      await refreshLocalData();
      return w;
    },
    [userId, refreshLocalData]
  );

  const recordWorkoutSet = useCallback(
    async (params: {
      id?: string;
      workoutId: string;
      exerciseId: string;
      position: number;
      input: WorkoutSetInput;
    }) => {
      const saved = await mobileRepository.upsertWorkoutSet(params);
      await refreshLocalData();
      void triggerSync();
      return saved;
    },
    [refreshLocalData, triggerSync]
  );

  const deleteWorkoutSet = useCallback(
    async (setId: string) => {
      await mobileRepository.softDeleteWorkoutSet(setId);
      await refreshLocalData();
      void triggerSync();
    },
    [refreshLocalData, triggerSync]
  );

  const completeWorkoutSession = useCallback(
    async (workoutId: string) => {
      await mobileRepository.finishWorkout(workoutId);
      await refreshLocalData();
      void triggerSync();
    },
    [refreshLocalData, triggerSync]
  );

  const deleteWorkoutSession = useCallback(
    async (workoutId: string) => {
      await mobileRepository.softDeleteWorkout(workoutId);
      await refreshLocalData();
      void triggerSync();
    },
    [refreshLocalData, triggerSync]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const client = getMobileSupabaseClient();
      if (!client) {
        setUserEmail(email);
        return;
      }
      const { data, error } = await client.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw new Error(error.message);
      if (data.user) {
        setUserId(data.user.id);
        setUserEmail(data.user.email ?? email);
        const res = await syncEngine.onSessionRestored(data.user.id);
        setLastSyncResult(res);
        await refreshLocalData();
      }
    },
    [refreshLocalData]
  );

  const signUp = useCallback(
    async (email: string, password: string) => {
      const client = getMobileSupabaseClient();
      if (!client) {
        setUserEmail(email);
        return;
      }
      const { data, error } = await client.auth.signUp({ email, password });
      if (error) throw new Error(error.message);
      if (data.user) {
        setUserId(data.user.id);
        setUserEmail(data.user.email ?? email);
        await syncEngine.onSessionRestored(data.user.id);
        await refreshLocalData();
      }
    },
    [refreshLocalData]
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    const client = getMobileSupabaseClient();
    if (!client) return;
    const { error } = await client.auth.resetPasswordForEmail(email);
    if (error) throw new Error(error.message);
  }, []);

  const signOut = useCallback(async () => {
    const client = getMobileSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setUserEmail(null);
    setUserId(LOCAL_OFFLINE_USER_ID);
  }, []);

  const deleteAccount = useCallback(async () => {
    const client = getMobileSupabaseClient();
    if (client) {
      const { error } = await client.rpc('delete_own_account');
      if (error) throw new Error(error.message);
      await client.auth.signOut();
    }
    await mobileRepository.resetDatabase();
    setUserEmail(null);
    setUserId(LOCAL_OFFLINE_USER_ID);
    await refreshLocalData();
  }, [refreshLocalData]);

  const value = useMemo(
    () => ({
      ready,
      userEmail,
      userId,
      exercises,
      templates,
      workouts,
      workoutSets,
      pendingQueueItems,
      pendingQueueCount: pendingQueueItems.length,
      lastSyncResult,
      syncing,
      pickedExerciseId,
      setPickedExerciseId,
      refreshLocalData,
      triggerSync,
      recoverDatabase,
      createExercise,
      createTemplate,
      deleteTemplate,
      startWorkoutSession,
      recordWorkoutSet,
      deleteWorkoutSet,
      completeWorkoutSession,
      deleteWorkoutSession,
      signIn,
      signUp,
      sendPasswordReset,
      signOut,
      deleteAccount,
    }),
    [
      ready,
      userEmail,
      userId,
      exercises,
      templates,
      workouts,
      workoutSets,
      pendingQueueItems,
      lastSyncResult,
      syncing,
      pickedExerciseId,
      refreshLocalData,
      triggerSync,
      recoverDatabase,
      createExercise,
      createTemplate,
      deleteTemplate,
      startWorkoutSession,
      recordWorkoutSet,
      deleteWorkoutSet,
      completeWorkoutSession,
      deleteWorkoutSession,
      signIn,
      signUp,
      sendPasswordReset,
      signOut,
      deleteAccount,
    ]
  );

  return (
    <MobileDataContext.Provider value={value}>
      {children}
    </MobileDataContext.Provider>
  );
}

export function useMobileData(): MobileDataContextValue {
  const ctx = useContext(MobileDataContext);
  if (!ctx) {
    throw new Error('useMobileData must be used inside MobileDataProvider');
  }
  return ctx;
}
