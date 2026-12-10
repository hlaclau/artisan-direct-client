import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { API_BASE_URL, authClient, useSession } from '../lib/auth-client'

type Feedback = { type: 'success' | 'error'; message: string } | null
const MAX_PROFILE_PHOTO_SIZE = 5 * 1024 * 1024
const PROFILE_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function splitName(name: string | undefined) {
  const [firstName = '', ...lastName] = (name ?? '').trim().split(/\s+/).filter(Boolean)
  return { firstName, lastName: lastName.join(' ') }
}

export function AccountPage() {
  const { user } = useAuth()
  const { refetch } = useSession()
  const navigate = useNavigate()
  const [firstName, setFirstName] = useState(() => splitName(user?.name).firstName)
  const [lastName, setLastName] = useState(() => splitName(user?.name).lastName)
  const [email, setEmail] = useState(user?.email ?? '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [photoFeedback, setPhotoFeedback] = useState<Feedback>(null)
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null)
  const [isProfileSaving, setIsProfileSaving] = useState(false)
  const [isEmailSaving, setIsEmailSaving] = useState(false)
  const [isPasswordSaving, setIsPasswordSaving] = useState(false)
  const [isPhotoSaving, setIsPhotoSaving] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isDeletingAccount, setIsDeletingAccount] = useState(false)
  const [deleteFeedback, setDeleteFeedback] = useState('')
  const profilePhotoInput = useRef<HTMLInputElement>(null)
  const profilePhotoUrl = user?.image ? new URL(user.image, API_BASE_URL).toString() : null

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    setProfilePhoto(event.target.files?.[0] ?? null)
    setPhotoFeedback(null)
  }

  const handlePhotoSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!profilePhoto) {
      setPhotoFeedback({ type: 'error', message: 'Sélectionnez une image à envoyer.' })
      return
    }
    if (!PROFILE_PHOTO_TYPES.includes(profilePhoto.type)) {
      setPhotoFeedback({
        type: 'error',
        message: 'Choisissez une image JPEG, PNG ou WebP.',
      })
      return
    }
    if (profilePhoto.size > MAX_PROFILE_PHOTO_SIZE) {
      setPhotoFeedback({ type: 'error', message: 'La photo ne doit pas dépasser 5 Mo.' })
      return
    }

    setIsPhotoSaving(true)
    setPhotoFeedback(null)
    const formData = new FormData()
    formData.set('file', profilePhoto)
    try {
      const response = await fetch(new URL('/api/profile/avatar', API_BASE_URL), {
        method: 'POST',
        credentials: 'include',
        body: formData,
      })
      if (!response.ok) {
        const message =
          response.status === 401
            ? 'Votre session a expiré. Reconnectez-vous puis réessayez.'
            : response.status === 413
              ? 'La photo ne doit pas dépasser 5 Mo.'
              : response.status === 415
                ? 'Choisissez une image JPEG, PNG ou WebP valide.'
                : 'L’envoi de la photo a échoué. Réessayez.'
        setPhotoFeedback({ type: 'error', message })
        return
      }

      await refetch()
      setProfilePhoto(null)
      if (profilePhotoInput.current) profilePhotoInput.current.value = ''
      setPhotoFeedback({ type: 'success', message: 'Votre photo de profil a été mise à jour.' })
    } catch {
      setPhotoFeedback({
        type: 'error',
        message: 'Le service est momentanément indisponible. Réessayez plus tard.',
      })
    } finally {
      setIsPhotoSaving(false)
    }
  }

  const handleProfileSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedFirstName = firstName.trim()
    const trimmedLastName = lastName.trim()
    if (!trimmedFirstName || !trimmedLastName) {
      setFeedback({ type: 'error', message: 'Veuillez saisir votre prénom et votre nom.' })
      return
    }

    setIsProfileSaving(true)
    setFeedback(null)
    try {
      const { error } = await authClient.updateUser({
        name: `${trimmedFirstName} ${trimmedLastName}`,
      })
      if (error) {
        setFeedback({
          type: 'error',
          message: 'La mise à jour a échoué. Vérifiez vos informations et réessayez.',
        })
        return
      }

      await refetch()
      setFeedback({ type: 'success', message: 'Vos informations ont été mises à jour.' })
    } catch {
      setFeedback({
        type: 'error',
        message: 'Le service est momentanément indisponible. Réessayez plus tard.',
      })
    } finally {
      setIsProfileSaving(false)
    }
  }

  const handleEmailSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextEmail = email.trim().toLowerCase()
    if (!nextEmail || nextEmail === user?.email.toLowerCase()) {
      setFeedback({ type: 'error', message: 'Saisissez une nouvelle adresse email.' })
      return
    }

    setIsEmailSaving(true)
    setFeedback(null)
    try {
      const { error } = await authClient.changeEmail({ newEmail: nextEmail })
      if (error) {
        setFeedback({
          type: 'error',
          message: "L'adresse email n'a pas pu être mise à jour. Vérifiez-la puis réessayez.",
        })
        return
      }

      const session = await authClient.getSession()
      if (session.error || !session.data?.user) {
        setFeedback({
          type: 'error',
          message: 'Impossible de vérifier la mise à jour. Réessayez plus tard.',
        })
        return
      }
      if (session.data.user.email.toLowerCase() !== nextEmail) {
        setFeedback({
          type: 'error',
          message: 'Cette adresse est peut-être déjà utilisée. Vérifiez-la puis réessayez.',
        })
        return
      }

      await refetch()
      setEmail(nextEmail)
      setFeedback({ type: 'success', message: 'Votre adresse email a été mise à jour.' })
    } catch {
      setFeedback({
        type: 'error',
        message: 'Le service est momentanément indisponible. Réessayez plus tard.',
      })
    } finally {
      setIsEmailSaving(false)
    }
  }

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (newPassword.length < 8) {
      setFeedback({
        type: 'error',
        message: 'Le nouveau mot de passe doit contenir au moins 8 caractères.',
      })
      return
    }
    if (newPassword !== confirmPassword) {
      setFeedback({
        type: 'error',
        message: 'La confirmation ne correspond pas au nouveau mot de passe.',
      })
      return
    }

    setIsPasswordSaving(true)
    setFeedback(null)
    try {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      })
      if (error) {
        setFeedback({
          type: 'error',
          message: 'Le mot de passe actuel est incorrect ou le nouveau mot de passe est invalide.',
        })
        return
      }

      await refetch()
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setFeedback({ type: 'success', message: 'Votre mot de passe a été mis à jour.' })
    } catch {
      setFeedback({
        type: 'error',
        message: 'Le service est momentanément indisponible. Réessayez plus tard.',
      })
    } finally {
      setIsPasswordSaving(false)
    }
  }

  const handleDeleteAccount = async () => {
    setIsDeletingAccount(true)
    setDeleteFeedback('')
    try {
      const { error } = await authClient.deleteUser({})
      if (error) {
        setDeleteFeedback(
          error.code === 'SESSION_EXPIRED'
            ? 'Votre session a expiré. Reconnectez-vous puis réessayez.'
            : 'La suppression du compte a échoué. Réessayez plus tard.',
        )
        return
      }

      await refetch()
      navigate('/')
    } catch {
      setDeleteFeedback('Le service est momentanément indisponible. Réessayez plus tard.')
    } finally {
      setIsDeletingAccount(false)
    }
  }

  const inputClassName =
    'mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-stone-900 outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15'
  const labelClassName = 'block text-sm font-medium text-stone-700'

  return (
    <main className="min-h-[calc(100vh-73px)] bg-stone-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 border-b border-stone-200 pb-6">
          <p className="text-sm font-medium text-emerald-800">Espace personnel</p>
          <h1 className="mt-1 text-3xl font-bold text-stone-900">Mon compte</h1>
          <p className="mt-2 text-stone-600">
            Consultez et gérez les informations de votre compte.
          </p>
        </div>

        {feedback && (
          <p
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`mb-6 rounded-md border px-4 py-3 text-sm ${
              feedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            {feedback.message}
          </p>
        )}

        <section aria-labelledby="photo-heading" className="border-b border-stone-200 py-7">
          <div className="mb-5">
            <h2 id="photo-heading" className="text-xl font-semibold text-stone-900">
              Photo de profil
            </h2>
          </div>
          {photoFeedback && (
            <p
              role={photoFeedback.type === 'error' ? 'alert' : 'status'}
              className={`mb-4 rounded-md border px-4 py-3 text-sm ${
                photoFeedback.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
              {photoFeedback.message}
            </p>
          )}
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            {profilePhotoUrl ? (
              <img
                src={profilePhotoUrl}
                alt="Photo de profil actuelle"
                className="h-24 w-24 rounded-full border border-stone-200 object-cover"
              />
            ) : (
              <div
                role="img"
                aria-label="Aucune photo de profil"
                className="flex h-24 w-24 items-center justify-center rounded-full bg-stone-200 text-2xl font-semibold text-stone-600"
              >
                {user?.name.slice(0, 1).toUpperCase() ?? '?'}
              </div>
            )}
            <form onSubmit={handlePhotoSubmit} className="flex flex-1 flex-col items-start gap-3">
              <label className={labelClassName} htmlFor="profilePhoto">
                Ajouter ou remplacer la photo
                <input
                  id="profilePhoto"
                  ref={profilePhotoInput}
                  name="profilePhoto"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="mt-1 block w-full text-sm text-stone-700 file:mr-3 file:rounded-md file:border-0 file:bg-stone-200 file:px-3 file:py-2 file:font-medium file:text-stone-800 hover:file:bg-stone-300"
                />
              </label>
              <p className="text-xs text-stone-500">JPEG, PNG ou WebP, 5 Mo maximum.</p>
              <button
                type="submit"
                disabled={!profilePhoto || isPhotoSaving}
                className="rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPhotoSaving ? 'Envoi en cours...' : 'Enregistrer la photo'}
              </button>
            </form>
          </div>
        </section>

        <section aria-labelledby="profile-heading" className="border-b border-stone-200 py-7">
          <div className="mb-5">
            <h2 id="profile-heading" className="text-xl font-semibold text-stone-900">
              Informations du compte
            </h2>
            <p className="mt-1 text-sm text-stone-600">Adresse email : {user?.email}</p>
          </div>
          <form onSubmit={handleProfileSubmit} className="grid gap-4 sm:grid-cols-2">
            <label className={labelClassName} htmlFor="firstName">
              Prénom
              <input
                id="firstName"
                name="firstName"
                autoComplete="given-name"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                className={inputClassName}
                required
              />
            </label>
            <label className={labelClassName} htmlFor="lastName">
              Nom
              <input
                id="lastName"
                name="lastName"
                autoComplete="family-name"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                className={inputClassName}
                required
              />
            </label>
            <p className="text-xs text-stone-500 sm:col-span-2">
              La modification est prise en compte immédiatement, sans confirmation par email.
            </p>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={isProfileSaving}
                className="rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isProfileSaving ? 'Enregistrement...' : 'Enregistrer les modifications'}
              </button>
            </div>
          </form>
        </section>

        <section aria-labelledby="email-heading" className="border-b border-stone-200 py-7">
          <div className="mb-5">
            <h2 id="email-heading" className="text-xl font-semibold text-stone-900">
              Modifier l’adresse email
            </h2>
            <p className="mt-1 text-sm text-stone-600">Adresse actuelle : {user?.email}</p>
          </div>
          <form onSubmit={handleEmailSubmit} className="grid gap-4 sm:grid-cols-2">
            <label className={`${labelClassName} sm:col-span-2`} htmlFor="accountEmail">
              Nouvelle adresse email
              <input
                id="accountEmail"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={inputClassName}
                required
              />
            </label>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={isEmailSaving}
                className="rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isEmailSaving ? 'Enregistrement...' : 'Mettre à jour l’adresse email'}
              </button>
            </div>
          </form>
        </section>

        <section aria-labelledby="password-heading" className="border-b border-stone-200 py-7">
          <div className="mb-5">
            <h2 id="password-heading" className="text-xl font-semibold text-stone-900">
              Changer le mot de passe
            </h2>
          </div>
          <form onSubmit={handlePasswordSubmit} className="grid gap-4 sm:grid-cols-2">
            <label className={`${labelClassName} sm:col-span-2`} htmlFor="currentPassword">
              Mot de passe actuel
              <input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className={inputClassName}
                required
              />
            </label>
            <label className={labelClassName} htmlFor="newPassword">
              Nouveau mot de passe
              <input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className={inputClassName}
                required
              />
            </label>
            <label className={labelClassName} htmlFor="confirmPassword">
              Confirmer le nouveau mot de passe
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className={inputClassName}
                required
              />
            </label>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={isPasswordSaving}
                className="rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPasswordSaving ? 'Enregistrement...' : 'Mettre à jour le mot de passe'}
              </button>
            </div>
          </form>
        </section>

        <section aria-labelledby="delete-heading" className="py-7">
          <h2 id="delete-heading" className="text-xl font-semibold text-stone-900">
            Supprimer le compte
          </h2>
          <p className="mt-1 max-w-xl text-sm text-stone-600">
            Cette action est définitive. Vous serez déconnecté après confirmation.
          </p>
          <button
            type="button"
            onClick={() => {
              setDeleteFeedback('')
              setIsDeleteDialogOpen(true)
            }}
            className="mt-4 rounded-md border border-red-300 px-4 py-2 text-sm font-medium text-red-800 transition hover:bg-red-50"
          >
            Supprimer mon compte
          </button>
        </section>
      </div>

      {isDeleteDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            className="w-full max-w-md rounded-lg border border-stone-200 bg-white p-6 shadow-xl"
          >
            <h2 id="delete-dialog-title" className="text-xl font-semibold text-stone-900">
              Confirmer la suppression ?
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              Votre compte sera supprimé et vous serez déconnecté.
            </p>
            {deleteFeedback && (
              <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">
                {deleteFeedback}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setDeleteFeedback('')
                  setIsDeleteDialogOpen(false)
                }}
                disabled={isDeletingAccount}
                className="rounded-md border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={isDeletingAccount}
                className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isDeletingAccount ? 'Suppression en cours...' : 'Confirmer la suppression'}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
