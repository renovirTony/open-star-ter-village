/** @jest-environment jsdom */
import React from 'react';
import { fireEvent, render, waitFor, type RenderResult } from '@testing-library/react';
import { DEFAULT_EXPERIMENTS } from '@/game/standard/config';
import { DEFAULT_STANDARD_OPTIONS } from '@/game/standard/options';
import { LobbyClientError } from 'boardgame.io/client';
import Lobby from './Lobby';
import { CreatedRoomJoinError } from './actions';

const mockPush = jest.fn();
const mockCreateRoom = jest.fn();

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/lib/useLobbyUpdates', () => ({ useLobbyUpdates: () => undefined }));
jest.mock('@/components/lobby/LobbyNav', () => ({ __esModule: true, default: () => <nav>Lobby</nav> }));
jest.mock('@/components/GameIntentTracker', () => ({ __esModule: true, default: () => null }));
jest.mock('./actions', () => ({
  ...jest.requireActual('./actions'),
  createRoom: (...args: unknown[]) => mockCreateRoom(...args),
  listPublicMatches: async () => [],
}));

const playerCount = (view: ReturnType<typeof render>, count: number) =>
  view.getByRole('group', { name: /Players/ }).querySelectorAll('button')[count - 2] as HTMLButtonElement;

describe('a room whose host-seat join was lost (guest)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockPush.mockReset();
    mockCreateRoom.mockReset();
  });

  it('lets the player abandon the half-made room and create a fresh one', async () => {
    // The join committed but its response was lost; every retry of that room is refused.
    mockCreateRoom
      .mockRejectedValueOnce(new CreatedRoomJoinError('lost-room', new TypeError('Failed to fetch')))
      .mockRejectedValueOnce(new CreatedRoomJoinError('lost-room', new LobbyClientError('HTTP status 409', { status: 409 })))
      .mockResolvedValueOnce({ matchID: 'fresh-room', playerID: '0', credential: 'host-secret', playerName: 'Ann' });
    const view = render(<Lobby memberAvailable={false} signOut={async () => undefined} />);
    fireEvent.change(view.getByLabelText(/Player name/), { target: { value: 'Ann' } });
    expect(view.queryByTestId('create-fresh-room')).toBeNull();

    fireEvent.click(view.getByText('建立房間 · Create'));
    await waitFor(() => expect(view.getByRole('alert')).toBeTruthy());
    fireEvent.click(view.getByText('重試建立房間 · Retry create'));
    await waitFor(() => expect(mockCreateRoom).toHaveBeenCalledTimes(2));
    expect(mockCreateRoom.mock.calls[1]).toEqual(['Ann', 4, false, 'lost-room', { projectCardSet: 'v1' }]);
    await waitFor(() => expect(view.getByTestId('create-fresh-room')).toBeTruthy());
    // Stuck on that room: its size cannot change.
    expect(playerCount(view, 3).disabled).toBe(true);

    fireEvent.click(view.getByTestId('create-fresh-room'));
    expect(view.queryByRole('alert')).toBeNull();
    expect(view.queryByTestId('create-fresh-room')).toBeNull();
    expect(playerCount(view, 3).disabled).toBe(false);
    fireEvent.click(playerCount(view, 3));
    fireEvent.click(view.getByText('建立房間 · Create'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/game/fresh-room'));
    expect(mockCreateRoom.mock.calls[2]).toEqual(['Ann', 3, false, undefined, { projectCardSet: 'v1' }]);
  });

  it('drops a signed-in host request it abandons, so it is never replayed', async () => {
    const pendingKey = 'open-star-ter-village.join-request.lost-room.0';
    mockCreateRoom.mockImplementationOnce(async () => {
      sessionStorage.setItem(pendingKey, '00000000-0000-4000-8000-000000000001');
      sessionStorage.setItem(`${pendingKey}.name`, 'Ann');
      throw new CreatedRoomJoinError('lost-room', new TypeError('Failed to fetch'));
    });
    const view = render(<Lobby memberAvailable nickname="Ann" signOut={async () => undefined} />);
    fireEvent.click(view.getByText('建立房間 · Create'));
    await waitFor(() => expect(view.getByTestId('create-fresh-room')).toBeTruthy());
    fireEvent.click(view.getByTestId('create-fresh-room'));
    expect(sessionStorage.getItem(pendingKey)).toBeNull();
    expect(sessionStorage.getItem(`${pendingKey}.name`)).toBeNull();
  });
});

describe('the project card set choice', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockPush.mockReset();
    mockCreateRoom.mockReset();
    mockCreateRoom.mockResolvedValue({ matchID: 'room-1', playerID: '0', credential: 'secret', playerName: 'Ann' });
  });

  it('creates the room with the deck the host picked', async () => {
    const view = render(<Lobby memberAvailable={false} signOut={async () => undefined} />);
    fireEvent.change(view.getByLabelText(/Player name/), { target: { value: 'Ann' } });
    fireEvent.click(view.getByText(/新版/));
    fireEvent.click(view.getByText('建立房間 · Create'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/game/room-1'));
    expect(mockCreateRoom.mock.calls[0]).toEqual(['Ann', 4, false, undefined, { projectCardSet: 'v2' }]);
  });

  it('survives signing in before creating', async () => {
    const guest = render(<Lobby memberAvailable signOut={async () => undefined} />);
    fireEvent.click(guest.getByText(/新版/));
    const signIn = guest.getByText(/登入後開房/);
    signIn.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(signIn);
    guest.unmount();

    const member = render(
      <Lobby memberAvailable nickname="Ann" signOut={async () => undefined} destination="/lobby?intent=create" />,
    );
    fireEvent.click(member.getByText('建立房間 · Create'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/game/room-1'));
    expect(mockCreateRoom.mock.calls[0]).toEqual(['Ann', 4, true, undefined, { projectCardSet: 'v2' }]);
  });
});

describe('choosing the rules', () => {
  const standardSetupData = {
    ruleset: 'tree-poc-v1',
    projectCardSet: 'v2',
    experiments: DEFAULT_EXPERIMENTS,
    standardOptions: { ...DEFAULT_STANDARD_OPTIONS, extraRounds: 1 },
  };

  const pickStandardRules = (view: RenderResult) => {
    fireEvent.click(view.getByText(/新版/));
    fireEvent.click(view.getByText(/^標準版/));
    fireEvent.click(view.getByText('+1 輪'));
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockPush.mockReset();
    mockCreateRoom.mockReset();
    mockCreateRoom.mockResolvedValue({ matchID: 'room-1', playerID: '0', credential: 'secret', playerName: 'Ann' });
  });

  it('offers the advanced settings only for Standard', () => {
    const view = render(<Lobby memberAvailable={false} signOut={async () => undefined} />);
    expect(view.queryByTestId('standard-rules-advanced')).toBeNull();
    fireEvent.click(view.getByText(/^標準版/));
    expect((view.getByTestId('standard-rules-advanced') as HTMLDetailsElement).open).toBe(false);
  });

  it('creates a Standard room with the chosen settings and deck', async () => {
    const view = render(<Lobby memberAvailable={false} signOut={async () => undefined} />);
    fireEvent.change(view.getByLabelText(/Player name/), { target: { value: 'Ann' } });
    pickStandardRules(view);
    fireEvent.click(view.getByText('建立房間 · Create'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/game/room-1'));
    expect(mockCreateRoom.mock.calls[0]).toEqual(['Ann', 4, false, undefined, standardSetupData]);
  });

  it('keeps the settings through signing in', async () => {
    const guest = render(<Lobby memberAvailable signOut={async () => undefined} />);
    pickStandardRules(guest);
    const signIn = guest.getByText(/登入後開房/);
    signIn.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(signIn);
    guest.unmount();

    const member = render(
      <Lobby memberAvailable nickname="Ann" signOut={async () => undefined} destination="/lobby?intent=create" />,
    );
    fireEvent.click(member.getByText('建立房間 · Create'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/game/room-1'));
    expect(mockCreateRoom.mock.calls[0]).toEqual(['Ann', 4, true, undefined, standardSetupData]);
  });
});

describe('a session cookie whose lookup failed (the member database is asleep)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockCreateRoom.mockReset();
  });

  it('never creates a guest room in its place', async () => {
    const view = render(<Lobby memberAvailable={false} sessionUnavailable signOut={async () => undefined} />);
    fireEvent.change(view.getByLabelText(/Player name/), { target: { value: 'Ann' } });
    expect(view.getByTestId('session-unavailable').textContent).toContain('We could not check your sign-in');
    const create = view.getByText('建立房間 · Create').closest('button')!;
    expect(create.disabled).toBe(true);
    fireEvent.click(create);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mockCreateRoom).not.toHaveBeenCalled();
  });
});
