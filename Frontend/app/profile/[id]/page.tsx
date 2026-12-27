'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import AppShell from '../../../src/components/layout/AppShell'
import PostCard from '../../../src/components/posts/PostCard'
import CreatePostModal from '../../../src/components/posts/CreatePostModal'
import ConnectionsModal from '../../../src/components/profile/ConnectionsModal'
import EditProfileModal from '../../../src/components/profile/EditProfileModal'
import Avatar from '../../../src/components/ui/Avatar'
import EmptyState from '../../../src/components/ui/EmptyState'
import {
  AwardIcon,
  CheckCircleIcon,
  ExternalLinkIcon,
  PlusIcon,
  ThumbsUpIcon,
  TrashIcon,
} from '../../../src/components/ui/Icons'
import { Skeleton } from '../../../src/components/ui/Skeleton'
import { useAuthContext } from '../../../src/context/AuthContext'
import { useCreateSkill, useDeleteSkill, useEndorseSkill } from '../../../src/hooks/useSkills'
import {
  useToggleFollow,
  useUserAchievements,
  useUserPosts,
  useUserProfile,
  useUserSkills,
} from '../../../src/hooks/useUsers'
import { extractApiError } from '../../../src/lib/api'
import { getCategoryLabel } from '../../../src/lib/constants'
import { cn } from '../../../src/lib/utils'
import { useToast } from '../../../src/providers/ToastProvider'
import type { Post, Skill } from '../../../src/types'

interface Props {
  params: { id: string }
}

export default function ProfilePage({ params }: Props) {
  const userId = params.id
  const { user: currentUser, isAuthenticated } = useAuthContext()
  const router = useRouter()
  const { showToast } = useToast()

  const { data: profile, isLoading, error } = useUserProfile(userId)
  const { data: posts, isLoading: postsLoading } = useUserPosts(userId)
  const { data: achievements } = useUserAchievements(userId)
  const { data: skills } = useUserSkills(userId)

  const { mutateAsync: toggleFollow, isPending: isFollowingBusy } = useToggleFollow()
  const { mutateAsync: createSkill, isPending: isAddingSkill } = useCreateSkill()
  const { mutateAsync: deleteSkill } = useDeleteSkill()
  const { mutateAsync: endorseSkill } = useEndorseSkill()

  const [tab, setTab] = useState<'posts' | 'milestones' | 'skills'>('posts')
  const [editOpen, setEditOpen] = useState(false)
  const [connectionsMode, setConnectionsMode] = useState<'followers' | 'following' | null>(null)
  const [editingPost, setEditingPost] = useState<Post | null>(null)
  const [postModalOpen, setPostModalOpen] = useState(false)

  // Add skill form state
  const [skillName, setSkillName] = useState('')
  const [skillCategory, setSkillCategory] = useState<Skill['category']>('technical')
  const [skillLevel, setSkillLevel] = useState(7)

  const isOwnProfile = Boolean(currentUser && profile && currentUser.id === profile.id)

  const handleFollow = async () => {
    if (!profile) return
    if (!isAuthenticated) {
      router.push('/login')
      return
    }
    try {
      await toggleFollow({ userId: profile.id, isFollowing: profile.is_following })
      showToast(profile.is_following ? 'Unfollowed.' : `Following ${profile.full_name}.`, 'success')
    } catch (err) {
      showToast(extractApiError(err, 'Could not update follow status.'), 'error')
    }
  }

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!skillName.trim()) return
    try {
      await createSkill({ name: skillName.trim(), category: skillCategory, level: skillLevel })
      setSkillName('')
      showToast('Skill added to your profile.', 'success')
    } catch (err) {
      showToast(extractApiError(err, 'Could not add skill.'), 'error')
    }
  }

  const handleEndorse = async (skillId: number) => {
    if (!isAuthenticated) {
      router.push('/login')
      return
    }
    try {
      await endorseSkill(skillId)
      showToast('Skill endorsed.', 'success')
    } catch (err) {
      showToast(extractApiError(err, 'Could not endorse skill.'), 'error')
    }
  }

  const handleDeleteSkill = async (skillId: number) => {
    try {
      await deleteSkill(skillId)
      showToast('Skill removed.', 'info')
    } catch (err) {
      showToast(extractApiError(err, 'Could not delete skill.'), 'error')
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl">
        {isLoading ? (
          <Skeleton className="h-56 w-full rounded-xl" />
        ) : error || !profile ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
            Student profile not found.
          </div>
        ) : (
          <>
            {/* Profile Header Card */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <Avatar src={profile.avatar} name={profile.full_name} size="xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h1 className="text-xl font-semibold text-slate-900">
                          {profile.full_name}
                        </h1>
                        {profile.campus_verified && (
                          <span title="Verified campus email" className="text-indigo-600">
                            <CheckCircleIcon className="h-4 w-4" />
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-500">@{profile.username}</p>
                    </div>

                    {isOwnProfile ? (
                      <button
                        type="button"
                        onClick={() => setEditOpen(true)}
                        className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit profile
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isFollowingBusy}
                        onClick={handleFollow}
                        className={cn(
                          'rounded-lg px-4 py-1.5 text-sm font-medium transition-colors',
                          profile.is_following
                            ? 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                        )}
                      >
                        {profile.is_following ? 'Following' : 'Follow'}
                      </button>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-medium text-indigo-700">
                      {getCategoryLabel(profile.field_of_interest)}
                    </span>
                    {profile.department && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">
                        {profile.department}
                      </span>
                    )}
                    {profile.year_of_study && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">
                        Year {profile.year_of_study}
                      </span>
                    )}
                  </div>

                  {profile.bio && (
                    <p className="mt-3 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                      {profile.bio}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-5 border-t border-slate-100 pt-4 text-sm">
                    <button
                      type="button"
                      onClick={() => setConnectionsMode('followers')}
                      className="hover:text-indigo-600"
                    >
                      <strong className="font-semibold text-slate-900">
                        {profile.followers_count}
                      </strong>{' '}
                      <span className="text-slate-500">followers</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConnectionsMode('following')}
                      className="hover:text-indigo-600"
                    >
                      <strong className="font-semibold text-slate-900">
                        {profile.following_count}
                      </strong>{' '}
                      <span className="text-slate-500">following</span>
                    </button>
                    <span>
                      <strong className="font-semibold text-slate-900">{profile.posts_count}</strong>{' '}
                      <span className="text-slate-500">posts</span>
                    </span>
                    <span>
                      <strong className="font-semibold text-slate-900">
                        {profile.achievements_count}
                      </strong>{' '}
                      <span className="text-slate-500">milestones</span>
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Tabs */}
            <div className="mt-6 flex gap-1 border-b border-slate-200">
              {(
                [
                  { id: 'posts', label: `Posts (${posts?.length ?? profile.posts_count})` },
                  {
                    id: 'milestones',
                    label: `Milestones (${achievements?.length ?? profile.achievements_count})`,
                  },
                  { id: 'skills', label: `Skills (${skills?.length ?? 0})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    '-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
                    tab === item.id
                      ? 'border-indigo-600 text-indigo-700'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Tab Panels */}
            <div className="mt-5">
              {tab === 'posts' && (
                <div className="space-y-4">
                  {isOwnProfile && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPost(null)
                          setPostModalOpen(true)
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                      >
                        <PlusIcon className="h-4 w-4" />
                        New post
                      </button>
                    </div>
                  )}
                  {postsLoading ? (
                    <Skeleton className="h-32 rounded-xl" />
                  ) : posts && posts.length > 0 ? (
                    posts.map((post) => (
                      <PostCard
                        key={post.id}
                        post={post}
                        onEdit={(p) => {
                          setEditingPost(p)
                          setPostModalOpen(true)
                        }}
                      />
                    ))
                  ) : (
                    <EmptyState
                      title="No achievement posts yet"
                      description={
                        isOwnProfile
                          ? 'Share your first project, award, or campus milestone.'
                          : 'This student has not published any achievement posts yet.'
                      }
                    />
                  )}
                </div>
              )}

              {tab === 'milestones' && (
                <div className="space-y-3">
                  {achievements && achievements.length > 0 ? (
                    achievements.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 bg-white p-5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                            {item.date_achieved && (
                              <p className="text-xs text-slate-500">
                                {new Date(item.date_achieved).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                            {getCategoryLabel(item.category)}
                          </span>
                        </div>
                        {item.description && (
                          <p className="mt-2 text-sm text-slate-700">{item.description}</p>
                        )}
                        {item.proof_url && (
                          <a
                            href={item.proof_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                          >
                            View proof <ExternalLinkIcon className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    ))
                  ) : (
                    <EmptyState
                      icon={<AwardIcon className="h-5 w-5" />}
                      title="No milestones recorded"
                      description="Structured milestones appear here as part of the student's digital portfolio."
                    />
                  )}
                </div>
              )}

              {tab === 'skills' && (
                <div className="space-y-4">
                  {isOwnProfile && (
                    <form
                      onSubmit={handleAddSkill}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4"
                    >
                      <input
                        value={skillName}
                        onChange={(e) => setSkillName(e.target.value)}
                        placeholder="Add skill (e.g., Python)"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
                        required
                      />
                      <select
                        value={skillCategory}
                        onChange={(e) => setSkillCategory(e.target.value as Skill['category'])}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                      >
                        <option value="technical">Technical</option>
                        <option value="academic">Academic</option>
                        <option value="creative">Creative</option>
                        <option value="leadership">Leadership</option>
                        <option value="soft">Soft Skills</option>
                      </select>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={skillLevel}
                          onChange={(e) => setSkillLevel(Number(e.target.value))}
                          className="w-16 rounded-lg border border-slate-300 px-2 py-2 text-sm"
                          title="Proficiency (1-10)"
                        />
                        <button
                          type="submit"
                          disabled={isAddingSkill}
                          className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                        >
                          Add
                        </button>
                      </div>
                    </form>
                  )}

                  {skills && skills.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {skills.map((skill) => (
                        <div
                          key={skill.id}
                          className="rounded-xl border border-slate-200 bg-white p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-semibold text-slate-900">{skill.name}</h4>
                              <p className="text-xs capitalize text-slate-500">
                                {skill.category} · Level {skill.level}/10
                              </p>
                            </div>
                            {isOwnProfile ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteSkill(skill.id)}
                                aria-label={`Delete ${skill.name}`}
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleEndorse(skill.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                              >
                                <ThumbsUpIcon className="h-3.5 w-3.5" />
                                Endorse
                              </button>
                            )}
                          </div>

                          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-indigo-600"
                              style={{ width: `${skill.level * 10}%` }}
                            />
                          </div>
                          <p className="mt-2 text-xs text-slate-500">
                            {skill.endorsements} peer endorsement{skill.endorsements === 1 ? '' : 's'}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      title="No skills listed yet"
                      description={
                        isOwnProfile
                          ? 'Add technical, creative, academic, or leadership skills so classmates can endorse you.'
                          : 'This student has not added skills yet.'
                      }
                    />
                  )}
                </div>
              )}
            </div>

            {isOwnProfile && currentUser && (
              <EditProfileModal
                isOpen={editOpen}
                onClose={() => setEditOpen(false)}
                user={currentUser}
              />
            )}

            <ConnectionsModal
              isOpen={Boolean(connectionsMode)}
              userId={profile.id}
              mode={connectionsMode || 'followers'}
              onClose={() => setConnectionsMode(null)}
            />

            <CreatePostModal
              isOpen={postModalOpen}
              onClose={() => {
                setPostModalOpen(false)
                setEditingPost(null)
              }}
              initialPost={editingPost}
            />
          </>
        )}
      </div>
    </AppShell>
  )
}
