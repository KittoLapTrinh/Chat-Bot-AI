'use client';

import { useState, useContext } from 'react';
import { Web3Context } from '../contexts/Web3Provider';

const PrivateKeyLogin = () => {
    const context = useContext(Web3Context);
    if (!context) return null;

    const { account, login, logout, isLoading } = context;
    const [privateKey, setPrivateKey] = useState('');

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault();
        if (privateKey.trim()) {
            login(privateKey.trim());
        } else {
            alert('Please enter a valid private key.');
        }
    };

    const truncateAddress = (address: string) => `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;

    if (account) {
        return (
            <div className="flex items-center space-x-4">
                <div className="px-4 py-2 bg-gray-800 border border-gray-600 rounded-full text-sm font-mono">
                    {truncateAddress(account)}
                </div>
                <button
                    onClick={logout}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-full transition-colors text-sm"
                >
                    Logout
                </button>
            </div>
        );
    }

    return (
        <form onSubmit={handleLogin} className="flex items-center space-x-2">
            <input
                type="password"
                value={privateKey}
                onChange={(e) => setPrivateKey(e.target.value)}
                placeholder="Enter your Private Key to Login"
                className="px-4 py-2 bg-gray-800 border border-gray-600 rounded-full text-sm font-mono w-72 text-white focus:ring-blue-500 focus:outline-none"
                autoComplete="off"
            />
            <button
                type="submit"
                disabled={isLoading}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-full transition-colors disabled:bg-gray-500"
            >
                {isLoading ? "Connecting..." : "Login"}
            </button>
        </form>
    );
};

export default PrivateKeyLogin;