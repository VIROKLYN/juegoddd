import React from 'react';
import { Cpu, Globe, Play, Sparkles, Trophy, Users } from 'lucide-react';
import { FORMATIONS, RULE_MODES, TEAM_LIST } from '../game/teams';
import type { CpuDifficulty, FormationId, GameMode, MatchRuleMode, TeamId } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';
import { TeamCrest } from './TeamCrest';

interface TitleScreenProps {
  gameMode: GameMode;
  setGameMode: (mode: GameMode) => void;
  onlineAction: 'create' | 'join';
  setOnlineAction: (action: 'create' | 'join') => void;
  playerName: string;
  setPlayerName: (name: string) => void;
  roomCodeInput: string;
  setRoomCodeInput: (code: string) => void;
  homeTeamId: TeamId;
  setHomeTeamId: (id: TeamId) => void;
  awayTeamId: TeamId;
  setAwayTeamId: (id: TeamId) => void;
  homeFormation: FormationId;
  setHomeFormation: (f: FormationId) => void;
  awayFormation: FormationId;
  setAwayFormation: (f: FormationId) => void;
  ruleMode: MatchRuleMode;
  setRuleMode: (r: MatchRuleMode) => void;
  cpuDifficulty: CpuDifficulty;
  setCpuDifficulty: (d: CpuDifficulty) => void;
  errorMsg: string | null;
  connecting: boolean;
  onStartPrimary: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  gameMode,
  setGameMode,
  onlineAction,
  setOnlineAction,
  playerName,
  setPlayerName,
  roomCodeInput,
  setRoomCodeInput,
  homeTeamId,
  setHomeTeamId,
  awayTeamId,
  setAwayTeamId,
  homeFormation,
  setHomeFormation,
  awayFormation,
  setAwayFormation,
  ruleMode,
  setRuleMode,
  cpuDifficulty,
  setCpuDifficulty,
  errorMsg,
  connecting,
  onStartPrimary,
}) => {
  const showAwayPicker = gameMode !== 'online';
  const primaryTeam = homeTeamId;
  const setPrimaryTeam = setHomeTeamId;
  const primaryFormation = homeFormation;
  const setPrimaryFormation = setHomeFormation;

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-y-auto bg-[#08121e] text-slate-100">
      {/* Subtle stadium floodlight & pitch line SVG stage */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden opacity-25" aria-hidden="true">
        <svg viewBox="0 0 1200 800" className="h-full w-full object-cover" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="stadiumGlow" cx="50%" cy="20%" r="70%">
              <stop offset="0%" stopColor="#166534" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#08121e" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1200" height="800" fill="url(#stadiumGlow)" />
          <circle cx="600" cy="420" r="150" fill="none" stroke="#facc15" strokeWidth="2" strokeOpacity="0.35" />
          <line x1="0" y1="420" x2="1200" y2="420" stroke="#ffffff" strokeWidth="1.5" strokeOpacity="0.2" />
          <rect x="340" y="60" width="520" height="700" rx="20" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeOpacity="0.18" />
        </svg>
      </div>

      {/* Top Brand + Install Bar */}
      <div className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="flex items-center gap-3 min-w-0">
          <svg width="44" height="44" viewBox="0 0 64 64" className="shrink-0" aria-hidden="true">
            <circle cx="32" cy="32" r="29" fill="#FACC15" stroke="#0B2559" strokeWidth="4" />
            <circle cx="32" cy="32" r="23" fill="#0B2559" />
            <path d="M14 25 L32 42 L50 25 L45 20 L32 32 L19 20 Z" fill="#FACC15" />
            <path d="M18 19 L32 29 L46 19 L42 15 L32 22 L22 15 Z" fill="#DC2626" />
          </svg>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl truncate">
              Fútbol Águila
            </h1>
            <p className="text-xs font-medium text-yellow-400/90 truncate">
              Juega en Safari, Chrome o como App
            </p>
          </div>
        </div>
        <PWAInstallButton compact />
      </div>

      {/* Main Content Grid */}
      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-3 sm:px-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-8">
        {/* Left Hero Pitch Preview & Highlights (Desktop + compact Mobile Hero) */}
        <section className="mb-3 flex flex-col justify-center lg:col-span-5 lg:mb-0">
          <div className="mb-2 flex items-center gap-3 lg:mb-5">
            <TeamCrest teamId={primaryTeam} size={50} className="sm:h-14 sm:w-14" />
            <div>
              <h2 className="font-display text-xl font-extrabold leading-tight text-white sm:text-4xl text-balance">
                Juega con el América desde el navegador
              </h2>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-300 sm:text-base max-w-prose">
            Funciona directo en <strong className="text-white">iPhone (Safari)</strong> y <strong className="text-white">Android (Chrome)</strong> sin descargar nada. Crea una sala, mándale el enlace y dispara el <strong className="text-yellow-400">Super Tiro Águila</strong>.
          </p>

          {/* Compact Visual Feature Strip */}
          <div className="mt-4 hidden grid-cols-3 gap-3 lg:grid">
            <div className="rounded-xl border border-slate-700/70 bg-slate-900/80 p-3">
              <div className="text-xs font-semibold text-yellow-400">En Línea</div>
              <div className="mt-1 text-xs text-slate-300">Sala privada con código e invitación por WhatsApp</div>
            </div>
            <div className="rounded-xl border border-slate-700/70 bg-slate-900/80 p-3">
              <div className="text-xs font-semibold text-emerald-400">Super Tiros</div>
              <div className="mt-1 text-xs text-slate-300">Carga tu barra con cada pase y dispara con fuego</div>
            </div>
            <div className="rounded-xl border border-slate-700/70 bg-slate-900/80 p-3">
              <div className="text-xs font-semibold text-sky-400">Modo Vertical</div>
              <div className="mt-1 text-xs text-slate-300">Cancha adaptada al pulgar en cualquier teléfono</div>
            </div>
          </div>
        </section>

        {/* Right Interactive Setup Card */}
        <section className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-700/80 bg-[#0d1b2e]/95 p-4 shadow-2xl sm:p-6">
            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#07111e] p-1" role="tablist" aria-label="Modo de juego">
              <button
                type="button"
                role="tab"
                aria-selected={gameMode === 'online'}
                onClick={() => setGameMode('online')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition sm:text-sm whitespace-nowrap ${
                  gameMode === 'online'
                    ? 'bg-yellow-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Globe className="h-4 w-4 shrink-0" />
                <span>En Línea</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={gameMode === 'cpu'}
                onClick={() => setGameMode('cpu')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition sm:text-sm whitespace-nowrap ${
                  gameMode === 'cpu'
                    ? 'bg-yellow-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Cpu className="h-4 w-4 shrink-0" />
                <span>Vs CPU</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={gameMode === 'local'}
                onClick={() => setGameMode('local')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition sm:text-sm whitespace-nowrap ${
                  gameMode === 'local'
                    ? 'bg-yellow-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Users className="h-4 w-4 shrink-0" />
                <span>Local 2P</span>
              </button>
            </div>

            {/* Online Sub-Controls */}
            {gameMode === 'online' && (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOnlineAction('create')}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition sm:text-sm ${
                      onlineAction === 'create'
                        ? 'border-yellow-400 bg-yellow-400/15 text-yellow-300'
                        : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    Crear Sala Nueva
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlineAction('join')}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition sm:text-sm ${
                      onlineAction === 'join'
                        ? 'border-yellow-400 bg-yellow-400/15 text-yellow-300'
                        : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    Unirme con Código
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="player-name-input" className="block text-xs font-semibold text-slate-300 mb-1">
                      Tu apodo
                    </label>
                    <input
                      id="player-name-input"
                      type="text"
                      maxLength={18}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="Ej. Águila 10"
                      className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#07111e] px-3 text-sm font-medium text-white placeholder-slate-500 focus:border-yellow-400 focus:outline-none"
                    />
                  </div>

                  {onlineAction === 'join' && (
                    <div>
                      <label htmlFor="room-code-input" className="block text-xs font-semibold text-slate-300 mb-1">
                        Código de sala
                      </label>
                      <input
                        id="room-code-input"
                        type="text"
                        maxLength={6}
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                        placeholder="Ej. AGU74"
                        className="font-mono-tabular min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#07111e] px-3 text-base font-bold uppercase tracking-widest text-yellow-300 placeholder-slate-500 focus:border-yellow-400 focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Team Selection */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-300">
                  {gameMode === 'online' ? 'Tu equipo' : 'Equipo Local (Tú)'}
                </span>
                <span className="text-xs font-semibold text-yellow-400">
                  {TEAM_LIST.find((t) => t.id === primaryTeam)?.name}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {TEAM_LIST.map((team) => {
                  const selected = primaryTeam === team.id;
                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => setPrimaryTeam(team.id)}
                      title={team.name}
                      aria-label={`Elegir ${team.name}`}
                      aria-pressed={selected}
                      className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border p-1.5 transition ${
                        selected
                          ? 'border-yellow-400 bg-yellow-400/15 ring-1 ring-yellow-400'
                          : 'border-slate-700/80 bg-[#07111e]/80 hover:border-slate-500'
                      }`}
                    >
                      <TeamCrest teamId={team.id} size={28} />
                      <span className="text-[10px] font-bold text-slate-200 leading-none truncate max-w-full">
                        {team.shortName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rival Team Selection (for CPU and Local 2P) */}
            {showAwayPicker && (
              <div className="mt-3">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-slate-300">
                    {gameMode === 'cpu' ? 'Rival (CPU)' : 'Equipo Visitante (Jugador 2)'}
                  </span>
                  <span className="text-xs font-semibold text-sky-300">
                    {TEAM_LIST.find((t) => t.id === awayTeamId)?.name}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {TEAM_LIST.map((team) => {
                    const selected = awayTeamId === team.id;
                    return (
                      <button
                        key={`away-${team.id}`}
                        type="button"
                        onClick={() => setAwayTeamId(team.id)}
                        title={team.name}
                        aria-label={`Elegir rival ${team.name}`}
                        aria-pressed={selected}
                        className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border p-1.5 transition ${
                          selected
                            ? 'border-sky-400 bg-sky-400/15 ring-1 ring-sky-400'
                            : 'border-slate-700/80 bg-[#07111e]/80 hover:border-slate-500'
                        }`}
                      >
                        <TeamCrest teamId={team.id} size={28} />
                        <span className="text-[10px] font-bold text-slate-200 leading-none truncate max-w-full">
                          {team.shortName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Formation & Match Rule Mode */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="formation-select" className="block text-xs font-semibold text-slate-300 mb-1">
                  Formación táctica
                </label>
                <select
                  id="formation-select"
                  value={primaryFormation}
                  onChange={(e) => {
                    const f = e.target.value as FormationId;
                    setPrimaryFormation(f);
                    if (gameMode === 'cpu') setAwayFormation(f);
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#07111e] px-3 text-sm font-medium text-white focus:border-yellow-400 focus:outline-none"
                >
                  {(Object.keys(FORMATIONS) as FormationId[]).map((fId) => (
                    <option key={fId} value={fId}>
                      {FORMATIONS[fId].label}
                    </option>
                  ))}
                </select>
              </div>

              {gameMode === 'cpu' ? (
                <div>
                  <label htmlFor="cpu-diff-select" className="block text-xs font-semibold text-slate-300 mb-1">
                    Nivel de la CPU
                  </label>
                  <select
                    id="cpu-diff-select"
                    value={cpuDifficulty}
                    onChange={(e) => setCpuDifficulty(e.target.value as CpuDifficulty)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#07111e] px-3 text-sm font-medium text-white focus:border-yellow-400 focus:outline-none"
                  >
                    <option value="relajado">Relajado (Fácil)</option>
                    <option value="normal">Competitivo (Normal)</option>
                    <option value="leyenda">Leyenda Águila (Difícil)</option>
                  </select>
                </div>
              ) : (
                gameMode === 'local' && (
                  <div>
                    <label htmlFor="away-formation-select" className="block text-xs font-semibold text-slate-300 mb-1">
                      Formación Visitante
                    </label>
                    <select
                      id="away-formation-select"
                      value={awayFormation}
                      onChange={(e) => setAwayFormation(e.target.value as FormationId)}
                      className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#07111e] px-3 text-sm font-medium text-white focus:border-yellow-400 focus:outline-none"
                    >
                      {(Object.keys(FORMATIONS) as FormationId[]).map((fId) => (
                        <option key={fId} value={fId}>
                          {FORMATIONS[fId].label}
                        </option>
                      ))}
                    </select>
                  </div>
                )
              )}

              {(gameMode !== 'online' || onlineAction === 'create') && (
                <div className={gameMode === 'online' ? '' : 'sm:col-span-2'}>
                  <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Modo de cancha
                  </span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(Object.keys(RULE_MODES) as MatchRuleMode[]).map((rId) => {
                      const rm = RULE_MODES[rId];
                      const active = ruleMode === rId;
                      return (
                        <button
                          key={rId}
                          type="button"
                          onClick={() => setRuleMode(rId)}
                          className={`flex min-h-[44px] flex-col items-start justify-center rounded-xl border px-3 py-1.5 text-left transition ${
                            active
                              ? 'border-emerald-400 bg-emerald-500/15 text-white'
                              : 'border-slate-700/80 bg-[#07111e]/80 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <span className="text-xs font-bold leading-tight">{rm.label}</span>
                          <span className="text-[10px] text-slate-400 leading-tight mt-0.5 line-clamp-1">
                            {rm.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-red-500/50 bg-red-950/60 px-3 py-2.5 text-xs font-medium text-red-200"
              >
                {errorMsg}
              </div>
            )}

            {/* Primary CTA */}
            <button
              type="button"
              data-start="true"
              disabled={connecting}
              onClick={onStartPrimary}
              className="mt-5 flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl bg-yellow-400 px-6 font-display text-base font-extrabold text-slate-950 shadow-lg transition hover:bg-yellow-300 active:scale-[0.98] disabled:opacity-60"
            >
              {gameMode === 'online' ? (
                onlineAction === 'create' ? (
                  <>
                    <Sparkles className="h-5 w-5" />
                    <span>{connecting ? 'Creando sala...' : 'Crear Sala en Línea'}</span>
                  </>
                ) : (
                  <>
                    <Trophy className="h-5 w-5" />
                    <span>{connecting ? 'Conectando...' : 'Unirse al Partido'}</span>
                  </>
                )
              ) : (
                <>
                  <Play className="h-5 w-5 fill-current" />
                  <span>¡Jugar Partido!</span>
                </>
              )}
            </button>
          </div>
        </section>
      </main>

      {/* Clean single-line control hint */}
      <footer className="relative z-10 px-4 pb-3 pt-1 text-center text-xs text-slate-400">
        Arrastra una ficha hacia atrás para apuntar · Suelta en el centro para cancelar · Activa Super Tiro al 100%
      </footer>
    </div>
  );
};
