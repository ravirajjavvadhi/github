import { NextResponse } from 'next/server';

const GITHUB_API_BASE = 'https://api.github.com';
const REPOS_PER_PAGE = 100;
const MAX_PARALLEL_REQUESTS = 8;

function buildHeaders() {
    const headers = {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
    };

    if (process.env.GITHUB_TOKEN) {
        headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    return headers;
}

function removeAuthHeader(headers) {
    if (!headers.Authorization) return headers;
    const { Authorization, ...publicHeaders } = headers;
    return publicHeaders;
}

function parseLastPage(linkHeader) {
    if (!linkHeader) return null;
    const match = linkHeader.match(/<[^>]*[?&]page=(\d+)[^>]*>;\s*rel="last"/);
    return match ? Number.parseInt(match[1], 10) : null;
}

async function fetchAllRepos(username, headers) {
    const repos = [];
    let page = 1;

    while (true) {
        let repoRes = await fetch(
            `${GITHUB_API_BASE}/users/${username}/repos?per_page=${REPOS_PER_PAGE}&page=${page}&sort=updated&type=owner`,
            { headers, cache: 'no-store' }
        );

        if (repoRes.status === 401 && headers.Authorization) {
            repoRes = await fetch(
                `${GITHUB_API_BASE}/users/${username}/repos?per_page=${REPOS_PER_PAGE}&page=${page}&sort=updated&type=owner`,
                { headers: removeAuthHeader(headers), cache: 'no-store' }
            );
        }

        if (!repoRes.ok) {
            if (repoRes.status === 404) throw new Error('User not found');
            if (repoRes.status === 403) throw new Error('Rate limit exceeded. Add GITHUB_TOKEN and try again.');
            throw new Error('Failed to fetch repository list');
        }

        const pageRepos = await repoRes.json();
        repos.push(...pageRepos);

        if (pageRepos.length < REPOS_PER_PAGE) break;
        page += 1;
    }

    return repos;
}

async function fetchAllOwnedReposForViewer(headers) {
    const repos = [];
    let page = 1;

    while (true) {
        const repoRes = await fetch(
            `${GITHUB_API_BASE}/user/repos?per_page=${REPOS_PER_PAGE}&page=${page}&sort=updated&affiliation=owner&visibility=all`,
            { headers, cache: 'no-store' }
        );

        if (!repoRes.ok) {
            if (repoRes.status === 403) throw new Error('Rate limit exceeded. Add GITHUB_TOKEN and try again.');
            if (repoRes.status === 401) throw new Error('Invalid GitHub token.');
            throw new Error('Failed to fetch repository list');
        }

        const pageRepos = await repoRes.json();
        repos.push(...pageRepos);

        if (pageRepos.length < REPOS_PER_PAGE) break;
        page += 1;
    }

    return repos;
}

async function fetchUserProfile(username, headers) {
    let userRes = await fetch(`${GITHUB_API_BASE}/users/${username}`, {
        headers,
        cache: 'no-store',
    });

    if (userRes.status === 401 && headers.Authorization) {
        userRes = await fetch(`${GITHUB_API_BASE}/users/${username}`, {
            headers: removeAuthHeader(headers),
            cache: 'no-store',
        });
    }

    if (!userRes.ok) {
        if (userRes.status === 404) throw new Error('User not found');
        if (userRes.status === 403) throw new Error('Rate limit exceeded. Add GITHUB_TOKEN and try again.');
        throw new Error('Failed to fetch user profile');
    }

    return userRes.json();
}

async function fetchViewerProfile(headers) {
    if (!process.env.GITHUB_TOKEN) return null;

    const userRes = await fetch(`${GITHUB_API_BASE}/user`, {
        headers,
        cache: 'no-store',
    });

    if (!userRes.ok) return null;
    return userRes.json();
}

async function fetchCommitCount(owner, repo, headers) {
    let commitRes = await fetch(
        `${GITHUB_API_BASE}/repos/${owner}/${repo}/commits?per_page=1`,
        { headers, cache: 'no-store' }
    );

    if (commitRes.status === 401 && headers.Authorization) {
        commitRes = await fetch(
            `${GITHUB_API_BASE}/repos/${owner}/${repo}/commits?per_page=1`,
            { headers: removeAuthHeader(headers), cache: 'no-store' }
        );
    }

    if (!commitRes.ok) {
        return {
            commits: 0,
            accurate: false,
        };
    }

    const linkHeader = commitRes.headers.get('link');
    const lastPage = parseLastPage(linkHeader);

    if (lastPage !== null) {
        return {
            commits: lastPage,
            accurate: true,
        };
    }

    const data = await commitRes.json();
    return {
        commits: Array.isArray(data) && data.length > 0 ? 1 : 0,
        accurate: true,
    };
}

async function mapWithConcurrency(items, worker, concurrency = MAX_PARALLEL_REQUESTS) {
    const results = new Array(items.length);
    let index = 0;

    async function runWorker() {
        while (index < items.length) {
            const currentIndex = index;
            index += 1;
            results[currentIndex] = await worker(items[currentIndex], currentIndex);
        }
    }

    const pool = Array.from({ length: Math.min(concurrency, items.length) }, () => runWorker());
    await Promise.all(pool);
    return results;
}

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const username = searchParams.get('username')?.trim();

    if (!username) {
        return NextResponse.json({ error: 'Username is required' }, { status: 400 });
    }

    try {
        const headers = buildHeaders();
        const [viewerProfile, publicUserProfile] = await Promise.all([
            fetchViewerProfile(headers),
            fetchUserProfile(username, headers),
        ]);

        const isSelfScanWithToken =
            viewerProfile &&
            typeof viewerProfile.login === 'string' &&
            viewerProfile.login.toLowerCase() === username.toLowerCase();

        const repos = isSelfScanWithToken
            ? await fetchAllOwnedReposForViewer(headers)
            : await fetchAllRepos(username, headers);

        const repoStats = await mapWithConcurrency(repos, async (repo) => {
            const { commits, accurate } = await fetchCommitCount(repo.owner.login, repo.name, headers);

            return {
                id: repo.id,
                name: repo.name,
                fullName: repo.full_name,
                url: repo.html_url,
                isFork: repo.fork,
                visibility: repo.visibility ?? (repo.private ? 'private' : 'public'),
                commits,
                accurate,
            };
        });

        const sortedStats = repoStats.sort((a, b) => b.commits - a.commits);
        const totalCommits = sortedStats.reduce((sum, repo) => sum + repo.commits, 0);
        const accurateCount = sortedStats.filter((repo) => repo.accurate).length;

        return NextResponse.json({
            username,
            repoScope: isSelfScanWithToken ? 'owned-all-token' : 'owned-public',
            commitScope: 'repository-total',
            githubPublicRepos: publicUserProfile.public_repos ?? sortedStats.length,
            privateReposIncluded: Boolean(isSelfScanWithToken),
            totalRepos: sortedStats.length,
            totalCommits,
            accurateRepos: accurateCount,
            scannedAt: new Date().toISOString(),
            repos: sortedStats,
        });

    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
