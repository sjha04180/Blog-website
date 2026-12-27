const express = require('express');
const router = express.Router();
const Post = require('../models/Post');
const User = require('../models/User');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const adminLayout = 'layouts/admin';

const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET environment variable is not set');
    }
    return secret;
};

const getCookieOptions = () => ({
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)
});

/**
 * 
 * Check Login
 */

const authMiddleware = (req, res, next) => {
    const token = req.cookies.token;

    if (!token) {
        return res.status(401).json({ message: 'Unauthorized' });
    }

    try {
        const decoded = jwt.verify(token, getJwtSecret());
        req.userId = decoded.userId;
        next();
    } catch (error) {
        res.status(401).json({ message: 'Unauthorized' });
    }

}

/**
 * GET
 * Admin - Login Page
 */

router.get('/admin', async (req, res, next) => {
    try {
        const locals = {
            title: "Admin",
            description: "Simple Blog created with NodeJs, Express & MongoDb."
        }

        res.render('admin/index', { locals, layout: adminLayout });
    } catch (error) {
        next(error);
    }
});

/**
 * POST
 * Admin - Check Login
 */

router.post('/admin', async (req, res, next) => {
    try {
        const { username, password } = req.body;

        const user = await User.findOne({ username })
        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' })
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({ message: 'Invalid credentials' })
        }

        const token = jwt.sign({ userId: user._id }, getJwtSecret());
        res.cookie('token', token, getCookieOptions());

        res.redirect('/dashboard');
    } catch (error) {
        next(error);
    }

});

/**
 * GET
 * Admin - Dashboard
 */

router.get('/dashboard', authMiddleware, async (req, res, next) => {
    try {
        const locals = {
            title: "Dashboard",
            description: "Simple Blog created with NodeJs, Express & MongoDb."
        }

        let perPage = 10;
        let page = parseInt(req.query.page, 10) || 1;

        const data = await Post.aggregate([{ $sort: { createdAt: -1 } }])
            .skip(perPage * page - perPage)
            .limit(perPage)
            .exec()

        const count = await Post.countDocuments();
        const nextPage = page + 1;
        const hasNextPage = nextPage <= Math.ceil(count / perPage)


        const dataOld = await Post.find();
        res.render('admin/dashboard', {
            locals,
            data,
            layout: adminLayout,
            dataOld,
            current: page,
            nextPage: hasNextPage ? nextPage : null
        });

    } catch (error) {
        next(error);
    }


});

/**
 * GET
 * Admin - Create New Post
 */

router.get('/add-post', authMiddleware, async (req, res, next) => {
    try {
        const locals = {
            title: 'Add Post',
            description: 'Simple Blog created with NodeJs, Express & MongoDb.'
        }

        res.render('admin/add-post', {
            locals,
            layout: adminLayout
        });

    } catch (error) {
        next(error);
    }

});

/**
 * POST
 * Admin - Create New Post
 */

router.post('/add-post', authMiddleware, async (req, res, next) => {
    try {
        const newPost = new Post({
            title: req.body.title,
            body: req.body.body
        });

        await Post.create(newPost);
        res.redirect('/dashboard');
    } catch (error) {
        next(error);
    }
});

/**
 * GET
 * Admin - Edit Post
 */

router.get('/edit-post/:id', authMiddleware, async (req, res, next) => {
    try {

        const locals = {
            title: 'Edit Post',
            description: 'Simple Blog created with NodeJs, Express & MongoDb.'
        }

        const data = await Post.findOne({ _id: req.params.id });
        if (!data) {
            return res.status(404).send('Post not found');
        }

        res.render('admin/edit-post', {
            locals,
            data,
            layout: adminLayout
        });
    } catch (error) {
        next(error);
    }

});

/**
 * PUT
 * Admin - Edit Post
 */

router.put('/edit-post/:id', authMiddleware, async (req, res, next) => {
    try {
        await Post.findByIdAndUpdate(req.params.id, {
            title: req.body.title,
            body: req.body.body,
            updatedAt: Date.now()
        });
        res.redirect(`/post/${req.params.id}`);
    } catch (error) {
        next(error);
    }

});

/**
 * POST
 * Admin - Register
 */

router.post('/register', async (req, res, next) => {
    try {
        const { username, password } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);

        try {
            const user = await User.create({ username, password: hashedPassword });
            return res.status(201).json({ message: 'User Created', user });
        } catch (error) {
            if (error.code === 11000) {
                return res.status(409).json({ message: 'User already in use' });
            }
            return res.status(500).json({ message: 'Internal server error' });
        }
    } catch (error) {
        next(error);
    }

});

/**
 * DELETE
 * Admin - Delete Post
 */

router.delete('/delete-post/:id', authMiddleware, async (req, res, next) => {
    try {
        await Post.deleteOne({ _id: req.params.id });
        res.redirect('/dashboard');
    } catch (error) {
        next(error);
    }

});

/**
 * GET
 * Admin - Logout
 */

router.get('/logout', (req, res) => {
    res.clearCookie('token', getCookieOptions());
    res.redirect('/');

});



module.exports = router